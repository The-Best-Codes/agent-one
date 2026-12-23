use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::{LazyLock, Mutex};
use tauri::{Runtime, Webview};
use tauri_plugin_log::log;
use tokio::sync::oneshot;

type SnapshotSender = oneshot::Sender<Option<Vec<u8>>>;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SnapshotSize {
    Logical,
    Full,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LoadError {
    pub url: Option<String>,
    pub kind: &'static str,
}

#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeState {
    pub url: Option<String>,
    pub title: Option<String>,
    pub loading: bool,
    pub can_go_back: bool,
    pub can_go_forward: bool,
    pub load_error: Option<LoadError>,
}

static LOAD_ERRORS: LazyLock<Mutex<HashMap<String, LoadError>>> =
    LazyLock::new(|| Mutex::new(HashMap::new()));

fn set_load_error(key: &str, error: Option<LoadError>) {
    if let Ok(mut errors) = LOAD_ERRORS.lock() {
        match error {
            Some(error) => errors.insert(key.to_string(), error),
            None => errors.remove(key),
        };
    }
}

#[cfg(any(target_os = "macos", windows))]
fn load_error(key: &str) -> Option<LoadError> {
    LOAD_ERRORS.lock().ok()?.get(key).cloned()
}

#[derive(Debug, Clone, Copy, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum HistoryAction {
    Back,
    Forward,
    Reload,
    Stop,
}

pub fn read_state<R: Runtime>(webview: &Webview<R>) -> oneshot::Receiver<NativeState> {
    let (sender, receiver) = oneshot::channel();
    let key = webview.label().to_string();
    if let Err(error) = webview.with_webview(move |platform| {
        let _ = sender.send(platform::read(&platform, &key));
    }) {
        log::error!("Failed to read browser tab state: {error}");
    }
    receiver
}

pub fn run_history<R: Runtime>(webview: &Webview<R>, action: HistoryAction) -> Result<(), String> {
    webview
        .with_webview(move |platform| platform::run(&platform, action))
        .map_err(|e| e.to_string())
}

pub fn track<R: Runtime>(webview: &Webview<R>) {
    let key = webview.label().to_string();
    if let Err(error) = webview.with_webview(move |platform| platform::track(&platform, key)) {
        log::error!("Failed to track browser tab state: {error}");
    }
}

#[cfg(windows)]
pub fn ensure_first_load<R: Runtime>(webview: &Webview<R>, url: String) {
    if let Err(error) = webview.with_webview(move |view| platform::ensure_first_load(&view, url)) {
        log::error!("Failed to watch the first load of a browser tab: {error}");
    }
}

#[cfg(windows)]
pub fn on_close_requested<R: Runtime>(webview: &Webview<R>, handler: impl Fn() + Send + 'static) {
    if let Err(error) =
        webview.with_webview(move |platform| platform::on_close_requested(&platform, handler))
    {
        log::error!("Failed to watch for a browser page closing itself: {error}");
    }
}

#[cfg(windows)]
pub fn guard_frames<R: Runtime>(
    webview: &Webview<R>,
    is_allowed: impl Fn(&str) -> bool + Send + 'static,
) {
    if let Err(error) =
        webview.with_webview(move |platform| platform::guard_frames(&platform, is_allowed))
    {
        log::error!("Failed to guard browser frames: {error}");
    }
}

pub fn snapshot<R: Runtime>(
    webview: &Webview<R>,
    size: SnapshotSize,
) -> oneshot::Receiver<Option<Vec<u8>>> {
    let (sender, receiver) = oneshot::channel();
    if let Err(error) =
        webview.with_webview(move |platform| platform::snapshot(&platform, size, sender))
    {
        log::error!("Failed to snapshot browser tab: {error}");
    }
    receiver
}

pub fn begin_reveal<R: Runtime>(webview: &Webview<R>) -> oneshot::Receiver<()> {
    let (sender, receiver) = oneshot::channel();
    if let Err(error) =
        webview.with_webview(move |platform| platform::begin_reveal(&platform, sender))
    {
        log::error!("Failed to reveal browser tab: {error}");
    }
    receiver
}

pub fn end_reveal<R: Runtime>(webview: &Webview<R>) {
    if let Err(error) = webview.with_webview(|platform| platform::end_reveal(&platform)) {
        log::error!("Failed to reveal browser tab: {error}");
    }
}

pub fn set_user_agent<R: Runtime>(
    webview: &Webview<R>,
    agent: Option<&'static str>,
) -> Result<(), String> {
    let key = webview.label().to_string();
    webview
        .with_webview(move |platform| platform::set_user_agent(&platform, &key, agent))
        .map_err(|e| e.to_string())
}

pub fn forget<R: Runtime>(webview: &Webview<R>) {
    platform::forget(webview.label());
    set_load_error(webview.label(), None);
}

#[cfg(target_os = "macos")]
mod platform {
    use super::{HistoryAction, LoadError, NativeState, SnapshotSender, SnapshotSize};
    use block2::RcBlock;
    use objc2::AnyThread;
    use objc2::rc::Retained;
    use objc2::runtime::{AnyClass, AnyObject, Imp, Sel};
    use objc2::{MainThreadMarker, ffi, msg_send, sel};
    use objc2_app_kit::{
        NSBitmapImageFileType, NSBitmapImageRep, NSDeviceRGBColorSpace, NSGraphicsContext, NSImage,
        NSImageInterpolation,
    };
    use objc2_foundation::{NSDictionary, NSError, NSPoint, NSRect, NSString, NSURL};
    use objc2_web_kit::{WKContentWorld, WKWebView};
    use std::cell::Cell;
    use std::collections::HashMap;
    use std::sync::{LazyLock, Mutex, Once};
    use tauri::webview::PlatformWebview;
    use tokio::sync::oneshot;

    static TRACKED: LazyLock<Mutex<HashMap<usize, String>>> =
        LazyLock::new(|| Mutex::new(HashMap::new()));

    fn view(platform: &PlatformWebview) -> &WKWebView {
        unsafe { &*platform.inner().cast::<WKWebView>() }
    }

    fn tracked_key(view: *mut AnyObject) -> Option<String> {
        TRACKED.lock().ok()?.get(&(view as usize)).cloned()
    }

    unsafe extern "C-unwind" fn did_start_provisional(
        _this: *mut AnyObject,
        _cmd: Sel,
        view: *mut AnyObject,
        _navigation: *mut AnyObject,
    ) {
        if let Some(key) = tracked_key(view) {
            super::set_load_error(&key, None);
        }
    }

    unsafe extern "C-unwind" fn did_fail_provisional(
        _this: *mut AnyObject,
        _cmd: Sel,
        view: *mut AnyObject,
        _navigation: *mut AnyObject,
        error: *mut NSError,
    ) {
        let (Some(key), Some(error)) = (tracked_key(view), unsafe { error.as_ref() }) else {
            return;
        };
        if error.domain().to_string() != "NSURLErrorDomain" {
            return;
        }
        let kind = match error.code() {
            -999 => return,
            -1009 => "offline",
            -1003 | -1006 => "dns",
            -1004 | -1005 => "connection",
            -1001 => "timeout",
            -1206..=-1200 => "certificate",
            _ => "other",
        };
        let info = error.userInfo();
        let url = info
            .objectForKey(&NSString::from_str("NSErrorFailingURLKey"))
            .and_then(|value| value.downcast::<NSURL>().ok())
            .and_then(|value| value.absoluteString())
            .or_else(|| {
                info.objectForKey(&NSString::from_str("NSErrorFailingURLStringKey"))
                    .and_then(|value| value.downcast::<NSString>().ok())
            })
            .map(|value| value.to_string());
        super::set_load_error(&key, Some(LoadError { url, kind }));
    }

    fn add_navigation_methods(class: &AnyClass) {
        static ADDED: Once = Once::new();
        ADDED.call_once(|| unsafe {
            let class = std::ptr::from_ref(class).cast_mut();
            ffi::class_addMethod(
                class,
                sel!(webView:didStartProvisionalNavigation:),
                std::mem::transmute::<
                    unsafe extern "C-unwind" fn(
                        *mut AnyObject,
                        Sel,
                        *mut AnyObject,
                        *mut AnyObject,
                    ),
                    Imp,
                >(did_start_provisional),
                c"v@:@@".as_ptr(),
            );
            ffi::class_addMethod(
                class,
                sel!(webView:didFailProvisionalNavigation:withError:),
                std::mem::transmute::<
                    unsafe extern "C-unwind" fn(
                        *mut AnyObject,
                        Sel,
                        *mut AnyObject,
                        *mut AnyObject,
                        *mut NSError,
                    ),
                    Imp,
                >(did_fail_provisional),
                c"v@:@@@".as_ptr(),
            );
        });
    }

    pub fn read(platform: &PlatformWebview, key: &str) -> NativeState {
        let view = view(platform);
        unsafe {
            NativeState {
                url: view
                    .URL()
                    .and_then(|url| url.absoluteString())
                    .map(|url| url.to_string()),
                title: view.title().map(|title| title.to_string()),
                loading: view.isLoading(),
                can_go_back: view.canGoBack(),
                can_go_forward: view.canGoForward(),
                load_error: super::load_error(key),
            }
        }
    }

    pub fn run(platform: &PlatformWebview, action: HistoryAction) {
        let view = view(platform);
        unsafe {
            match action {
                HistoryAction::Back => drop(view.goBack()),
                HistoryAction::Forward => drop(view.goForward()),
                HistoryAction::Reload => drop(view.reload()),
                HistoryAction::Stop => view.stopLoading(),
            }
        }
    }

    fn encode_png(image: &NSImage, size: SnapshotSize) -> Option<Vec<u8>> {
        let points = image.size();
        if points.width <= 0.0 || points.height <= 0.0 {
            return None;
        }
        let scale = match size {
            SnapshotSize::Logical => 1.0,
            SnapshotSize::Full => image
                .representations()
                .iter()
                .map(|rep| rep.pixelsWide() as f64 / points.width)
                .fold(1.0, f64::max),
        };
        let rep = unsafe {
            NSBitmapImageRep::initWithBitmapDataPlanes_pixelsWide_pixelsHigh_bitsPerSample_samplesPerPixel_hasAlpha_isPlanar_colorSpaceName_bytesPerRow_bitsPerPixel(
                NSBitmapImageRep::alloc(),
                std::ptr::null_mut(),
                (points.width * scale).round() as isize,
                (points.height * scale).round() as isize,
                8,
                4,
                true,
                false,
                NSDeviceRGBColorSpace,
                0,
                0,
            )
        }?;
        rep.setSize(points);
        let context = NSGraphicsContext::graphicsContextWithBitmapImageRep(&rep)?;
        NSGraphicsContext::saveGraphicsState_class();
        NSGraphicsContext::setCurrentContext(Some(&context));
        context.setImageInterpolation(NSImageInterpolation::High);
        image.drawInRect(NSRect::new(NSPoint::ZERO, points));
        NSGraphicsContext::restoreGraphicsState_class();
        let data = unsafe {
            rep.representationUsingType_properties(NSBitmapImageFileType::PNG, &NSDictionary::new())
        }?;
        Some(data.to_vec())
    }

    pub fn snapshot(platform: &PlatformWebview, size: SnapshotSize, sender: SnapshotSender) {
        let sender = Cell::new(Some(sender));
        let handler = RcBlock::new(move |image: *mut NSImage, _error: *mut NSError| {
            let bytes = unsafe { image.as_ref() }.and_then(|image| encode_png(image, size));
            if let Some(sender) = sender.take() {
                let _ = sender.send(bytes);
            }
        });
        unsafe { view(platform).takeSnapshotWithConfiguration_completionHandler(None, &handler) };
    }

    const PAINTED_SCRIPT: &str = "await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));";

    pub fn begin_reveal(platform: &PlatformWebview, sender: oneshot::Sender<()>) {
        let Some(mtm) = MainThreadMarker::new() else {
            let _ = sender.send(());
            return;
        };
        let view = view(platform);
        view.setAlphaValue(0.0);
        view.setHidden(false);
        let sender = Cell::new(Some(sender));
        let handler = RcBlock::new(move |_: *mut AnyObject, _: *mut NSError| {
            if let Some(sender) = sender.take() {
                let _ = sender.send(());
            }
        });
        unsafe {
            view.callAsyncJavaScript_arguments_inFrame_inContentWorld_completionHandler(
                &NSString::from_str(PAINTED_SCRIPT),
                None,
                None,
                &WKContentWorld::defaultClientWorld(mtm),
                Some(&handler),
            );
        }
    }

    pub fn end_reveal(platform: &PlatformWebview) {
        view(platform).setAlphaValue(1.0);
    }

    pub fn set_user_agent(platform: &PlatformWebview, _key: &str, agent: Option<&str>) {
        let agent = agent.map(NSString::from_str);
        unsafe { view(platform).setCustomUserAgent(agent.as_deref()) };
    }

    pub fn track(platform: &PlatformWebview, key: String) {
        let view = view(platform);
        let delegate: Option<Retained<AnyObject>> = unsafe { msg_send![view, navigationDelegate] };
        let Some(delegate) = delegate else {
            return;
        };
        add_navigation_methods(delegate.class());
        unsafe {
            let _: () = msg_send![view, setNavigationDelegate: &*delegate];
        }
        if let Ok(mut tracked) = TRACKED.lock() {
            tracked.insert(std::ptr::from_ref(view) as usize, key);
        }
    }

    pub fn forget(key: &str) {
        if let Ok(mut tracked) = TRACKED.lock() {
            tracked.retain(|_, tracked_key| tracked_key != key);
        }
    }
}

#[cfg(target_os = "linux")]
mod platform {
    use super::{HistoryAction, NativeState, SnapshotSender, SnapshotSize};
    use tauri::webview::PlatformWebview;
    use webkit2gtk::{SettingsExt, SnapshotOptions, SnapshotRegion, WebViewExt, gio};

    pub fn read(platform: &PlatformWebview, _key: &str) -> NativeState {
        let view = platform.inner();
        NativeState {
            url: view.uri().map(|url| url.to_string()),
            title: view.title().map(|title| title.to_string()),
            loading: view.is_loading(),
            can_go_back: view.can_go_back(),
            can_go_forward: view.can_go_forward(),
            load_error: None,
        }
    }

    pub fn run(platform: &PlatformWebview, action: HistoryAction) {
        let view = platform.inner();
        match action {
            HistoryAction::Back => view.go_back(),
            HistoryAction::Forward => view.go_forward(),
            HistoryAction::Reload => view.reload(),
            HistoryAction::Stop => view.stop_loading(),
        }
    }

    fn to_logical(image: cairo::ImageSurface) -> Option<cairo::ImageSurface> {
        let (scale_x, scale_y) = image.device_scale();
        if scale_x <= 1.0 && scale_y <= 1.0 {
            return Some(image);
        }
        let width = (f64::from(image.width()) / scale_x).round() as i32;
        let height = (f64::from(image.height()) / scale_y).round() as i32;
        let target = cairo::ImageSurface::create(cairo::Format::ARgb32, width, height).ok()?;
        let context = cairo::Context::new(&target).ok()?;
        context.set_source_surface(&image, 0.0, 0.0).ok()?;
        context.source().set_filter(cairo::Filter::Good);
        context.paint().ok()?;
        drop(context);
        Some(target)
    }

    pub fn snapshot(platform: &PlatformWebview, size: SnapshotSize, sender: SnapshotSender) {
        platform.inner().snapshot(
            SnapshotRegion::Visible,
            SnapshotOptions::NONE,
            None::<&gio::Cancellable>,
            move |surface| {
                let image = surface
                    .ok()
                    .and_then(|surface| cairo::ImageSurface::try_from(surface).ok())
                    .and_then(|image| match size {
                        SnapshotSize::Logical => to_logical(image),
                        SnapshotSize::Full => Some(image),
                    });
                let mut bytes = Vec::new();
                let encoded = image.is_some_and(|image| image.write_to_png(&mut bytes).is_ok());
                let _ = sender.send(encoded.then_some(bytes));
            },
        );
    }

    pub fn begin_reveal(_platform: &PlatformWebview, sender: tokio::sync::oneshot::Sender<()>) {
        let _ = sender.send(());
    }

    pub fn end_reveal(_platform: &PlatformWebview) {}

    pub fn set_user_agent(platform: &PlatformWebview, _key: &str, agent: Option<&str>) {
        if let Some(settings) = platform.inner().settings() {
            settings.set_user_agent(agent);
        }
    }

    pub fn track(_platform: &PlatformWebview, _key: String) {}

    pub fn forget(_key: &str) {}
}

#[cfg(windows)]
mod platform {
    use super::{HistoryAction, LoadError, NativeState, SnapshotSender, SnapshotSize};
    use std::cell::Cell;
    use std::collections::{HashMap, HashSet};
    use std::rc::Rc;
    use std::sync::{LazyLock, Mutex};
    use tauri::webview::PlatformWebview;
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        COREWEBVIEW2_CAPTURE_PREVIEW_IMAGE_FORMAT_PNG, COREWEBVIEW2_WEB_ERROR_STATUS,
        COREWEBVIEW2_WEB_ERROR_STATUS_CANNOT_CONNECT,
        COREWEBVIEW2_WEB_ERROR_STATUS_CERTIFICATE_COMMON_NAME_IS_INCORRECT,
        COREWEBVIEW2_WEB_ERROR_STATUS_CERTIFICATE_EXPIRED,
        COREWEBVIEW2_WEB_ERROR_STATUS_CERTIFICATE_IS_INVALID,
        COREWEBVIEW2_WEB_ERROR_STATUS_CERTIFICATE_REVOKED,
        COREWEBVIEW2_WEB_ERROR_STATUS_CLIENT_CERTIFICATE_CONTAINS_ERRORS,
        COREWEBVIEW2_WEB_ERROR_STATUS_CONNECTION_ABORTED,
        COREWEBVIEW2_WEB_ERROR_STATUS_CONNECTION_RESET, COREWEBVIEW2_WEB_ERROR_STATUS_DISCONNECTED,
        COREWEBVIEW2_WEB_ERROR_STATUS_HOST_NAME_NOT_RESOLVED,
        COREWEBVIEW2_WEB_ERROR_STATUS_SERVER_UNREACHABLE, COREWEBVIEW2_WEB_ERROR_STATUS_TIMEOUT,
        COREWEBVIEW2_WEB_ERROR_STATUS_UNKNOWN, ICoreWebView2, ICoreWebView2Controller,
        ICoreWebView2NavigationCompletedEventArgs2, ICoreWebView2Settings2,
    };
    use webview2_com::{
        CapturePreviewCompletedHandler, ContentLoadingEventHandler,
        NavigationCompletedEventHandler, NavigationStartingEventHandler,
        WindowCloseRequestedEventHandler, take_pwstr,
    };
    use windows::Win32::Foundation::HWND;
    use windows::Win32::System::Com::IStream;
    use windows::Win32::UI::Shell::{IStream_Read, IStream_Reset, IStream_Size, SHCreateMemStream};
    use windows::Win32::UI::WindowsAndMessaging::{GWL_STYLE, GetWindowLongPtrW, WS_VISIBLE};
    use windows::core::{BOOL, HSTRING, Interface, PWSTR};

    static LOADING: LazyLock<Mutex<HashSet<String>>> = LazyLock::new(|| Mutex::new(HashSet::new()));
    static DEFAULT_AGENTS: LazyLock<Mutex<HashMap<String, String>>> =
        LazyLock::new(|| Mutex::new(HashMap::new()));

    fn core(platform: &PlatformWebview) -> Option<ICoreWebView2> {
        unsafe { platform.controller().CoreWebView2().ok() }
    }

    fn set_loading(key: &str, loading: bool) {
        if let Ok(mut set) = LOADING.lock() {
            if loading {
                set.insert(key.to_string());
            } else {
                set.remove(key);
            }
        }
    }

    fn read_string(read: impl FnOnce(*mut PWSTR) -> windows::core::Result<()>) -> Option<String> {
        let mut value = PWSTR::null();
        read(&mut value).ok()?;
        Some(take_pwstr(value))
    }

    pub fn read(platform: &PlatformWebview, key: &str) -> NativeState {
        let Some(core) = core(platform) else {
            return NativeState::default();
        };
        let mut can_go_back = BOOL::default();
        let mut can_go_forward = BOOL::default();
        unsafe {
            let _ = core.CanGoBack(&mut can_go_back);
            let _ = core.CanGoForward(&mut can_go_forward);
            NativeState {
                url: read_string(|value| core.Source(value)),
                title: read_string(|value| core.DocumentTitle(value)),
                loading: LOADING.lock().is_ok_and(|set| set.contains(key)),
                can_go_back: can_go_back.as_bool(),
                can_go_forward: can_go_forward.as_bool(),
                load_error: super::load_error(key),
            }
        }
    }

    pub fn run(platform: &PlatformWebview, action: HistoryAction) {
        let Some(core) = core(platform) else {
            return;
        };
        unsafe {
            let _ = match action {
                HistoryAction::Back => core.GoBack(),
                HistoryAction::Forward => core.GoForward(),
                HistoryAction::Reload => core.Reload(),
                HistoryAction::Stop => core.Stop(),
            };
        }
    }

    fn read_stream(stream: &IStream) -> Option<Vec<u8>> {
        unsafe {
            IStream_Reset(stream).ok()?;
            let mut bytes = vec![0u8; usize::try_from(IStream_Size(stream).ok()?).ok()?];
            IStream_Read(
                stream,
                bytes.as_mut_ptr().cast(),
                u32::try_from(bytes.len()).ok()?,
            )
            .ok()?;
            Some(bytes)
        }
    }

    fn is_host_hidden(controller: &ICoreWebView2Controller) -> bool {
        let mut host = HWND::default();
        unsafe {
            controller.ParentWindow(&mut host).is_ok()
                && GetWindowLongPtrW(host, GWL_STYLE) & WS_VISIBLE.0 as isize == 0
        }
    }

    pub fn snapshot(platform: &PlatformWebview, _size: SnapshotSize, sender: SnapshotSender) {
        let (Some(core), Some(stream)) = (core(platform), unsafe { SHCreateMemStream(None) })
        else {
            return;
        };
        // Hidden webviews don't render, so the capture would never complete.
        let controller = platform.controller();
        if is_host_hidden(&controller) {
            let _ = unsafe { controller.SetIsVisible(true) };
        }
        let target = stream.clone();
        let handler = CapturePreviewCompletedHandler::create(Box::new(move |result| {
            if is_host_hidden(&controller) {
                let _ = unsafe { controller.SetIsVisible(false) };
            }
            let _ = sender.send(result.ok().and_then(|()| read_stream(&target)));
            Ok(())
        }));
        unsafe {
            let _ = core.CapturePreview(
                COREWEBVIEW2_CAPTURE_PREVIEW_IMAGE_FORMAT_PNG,
                &stream,
                &handler,
            );
        }
    }

    pub fn begin_reveal(_platform: &PlatformWebview, sender: tokio::sync::oneshot::Sender<()>) {
        let _ = sender.send(());
    }

    pub fn end_reveal(_platform: &PlatformWebview) {}

    pub fn set_user_agent(platform: &PlatformWebview, key: &str, agent: Option<&str>) {
        let Some(settings) = core(platform)
            .and_then(|core| unsafe { core.Settings() }.ok())
            .and_then(|settings| settings.cast::<ICoreWebView2Settings2>().ok())
        else {
            return;
        };
        let Ok(mut defaults) = DEFAULT_AGENTS.lock() else {
            return;
        };
        if !defaults.contains_key(key)
            && let Some(current) = read_string(|value| unsafe { settings.UserAgent(value) })
        {
            defaults.insert(key.to_string(), current);
        }
        let Some(agent) = agent.or_else(|| defaults.get(key).map(String::as_str)) else {
            return;
        };
        unsafe {
            let _ = settings.SetUserAgent(&HSTRING::from(agent));
        }
    }

    fn error_kind(status: COREWEBVIEW2_WEB_ERROR_STATUS, http_status: i32) -> &'static str {
        match status {
            // Refused connections are reported as unknown errors without a response.
            COREWEBVIEW2_WEB_ERROR_STATUS_UNKNOWN if http_status == 0 => "connection",
            COREWEBVIEW2_WEB_ERROR_STATUS_DISCONNECTED => "offline",
            COREWEBVIEW2_WEB_ERROR_STATUS_HOST_NAME_NOT_RESOLVED => "dns",
            COREWEBVIEW2_WEB_ERROR_STATUS_TIMEOUT => "timeout",
            COREWEBVIEW2_WEB_ERROR_STATUS_CANNOT_CONNECT
            | COREWEBVIEW2_WEB_ERROR_STATUS_CONNECTION_ABORTED
            | COREWEBVIEW2_WEB_ERROR_STATUS_CONNECTION_RESET
            | COREWEBVIEW2_WEB_ERROR_STATUS_SERVER_UNREACHABLE => "connection",
            COREWEBVIEW2_WEB_ERROR_STATUS_CERTIFICATE_COMMON_NAME_IS_INCORRECT
            | COREWEBVIEW2_WEB_ERROR_STATUS_CERTIFICATE_EXPIRED
            | COREWEBVIEW2_WEB_ERROR_STATUS_CERTIFICATE_IS_INVALID
            | COREWEBVIEW2_WEB_ERROR_STATUS_CERTIFICATE_REVOKED
            | COREWEBVIEW2_WEB_ERROR_STATUS_CLIENT_CERTIFICATE_CONTAINS_ERRORS => "certificate",
            _ => "other",
        }
    }

    pub fn on_close_requested(platform: &PlatformWebview, handler: impl Fn() + 'static) {
        let Some(core) = core(platform) else {
            return;
        };
        let mut token = 0i64;
        unsafe {
            let _ = core.add_WindowCloseRequested(
                &WindowCloseRequestedEventHandler::create(Box::new(move |_, _| {
                    handler();
                    Ok(())
                })),
                &mut token,
            );
        }
    }

    pub fn guard_frames(platform: &PlatformWebview, is_allowed: impl Fn(&str) -> bool + 'static) {
        let Some(core) = core(platform) else {
            return;
        };
        let mut token = 0i64;
        unsafe {
            let _ = core.add_FrameNavigationStarting(
                &NavigationStartingEventHandler::create(Box::new(move |_, args| {
                    if let Some(args) = args
                        && !read_string(|value| args.Uri(value)).is_some_and(|url| is_allowed(&url))
                    {
                        args.SetCancel(true)?;
                    }
                    Ok(())
                })),
                &mut token,
            );
        }
    }

    pub fn track(platform: &PlatformWebview, key: String) {
        let Some(core) = core(platform) else {
            return;
        };
        let started_key = key.clone();
        let error_page = Rc::new(Cell::new(false));
        let started_error_page = error_page.clone();
        let loading_error_page = error_page.clone();
        let mut token = 0i64;
        unsafe {
            let _ = core.add_NavigationStarting(
                &NavigationStartingEventHandler::create(Box::new(move |_, _| {
                    started_error_page.set(false);
                    super::set_load_error(&started_key, None);
                    set_loading(&started_key, true);
                    Ok(())
                })),
                &mut token,
            );
            let _ = core.add_ContentLoading(
                &ContentLoadingEventHandler::create(Box::new(move |_, args| {
                    if let Some(args) = args {
                        let mut is_error_page = BOOL::default();
                        args.IsErrorPage(&mut is_error_page)?;
                        loading_error_page.set(is_error_page.as_bool());
                    }
                    Ok(())
                })),
                &mut token,
            );
            let _ = core.add_NavigationCompleted(
                &NavigationCompletedEventHandler::create(Box::new(move |sender, args| {
                    if let (true, Some(sender), Some(args)) = (error_page.get(), sender, args) {
                        let mut status = COREWEBVIEW2_WEB_ERROR_STATUS::default();
                        let mut http_status = 0;
                        let _ = args.WebErrorStatus(&mut status);
                        if let Ok(args) = args.cast::<ICoreWebView2NavigationCompletedEventArgs2>()
                        {
                            let _ = args.HttpStatusCode(&mut http_status);
                        }
                        super::set_load_error(
                            &key,
                            Some(LoadError {
                                url: read_string(|value| sender.Source(value)),
                                kind: error_kind(status, http_status),
                            }),
                        );
                    }
                    set_loading(&key, false);
                    Ok(())
                })),
                &mut token,
            );
        }
    }

    /// WebView2 replaces the first navigation with `about:blank` when the tab's profile is new.
    pub fn ensure_first_load(platform: &PlatformWebview, url: String) {
        const BLANK: &str = "about:blank";
        let Some(core) = core(platform).filter(|_| url != BLANK) else {
            return;
        };
        let replaced = Rc::new(Cell::new(false));
        let started_replaced = replaced.clone();
        let done = Cell::new(false);
        let mut token = 0i64;
        unsafe {
            let _ = core.add_NavigationStarting(
                &NavigationStartingEventHandler::create(Box::new(move |_, args| {
                    let target = args.and_then(|args| read_string(|value| args.Uri(value)));
                    started_replaced.set(target.as_deref() == Some(BLANK));
                    Ok(())
                })),
                &mut token,
            );
            let _ = core.add_NavigationCompleted(
                &NavigationCompletedEventHandler::create(Box::new(move |sender, _| {
                    let Some(sender) = sender.filter(|_| !done.get()) else {
                        return Ok(());
                    };
                    let source = read_string(|value| sender.Source(value));
                    if source.as_deref() != Some(BLANK) {
                        done.set(true);
                    } else if replaced.get() {
                        done.set(true);
                        sender.Navigate(&HSTRING::from(url.as_str()))?;
                    }
                    Ok(())
                })),
                &mut token,
            );
        }
    }

    pub fn forget(key: &str) {
        set_loading(key, false);
        if let Ok(mut defaults) = DEFAULT_AGENTS.lock() {
            defaults.remove(key);
        }
    }
}
