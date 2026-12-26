pub mod adblock;
mod native;

use native::{HistoryAction, NativeState};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{LazyLock, Mutex};
use tauri::http::{Response, StatusCode, header};
use tauri::utils::mime_type::MimeType;
use tauri::webview::{DownloadEvent, NewWindowFeatures, NewWindowResponse, WebviewBuilder};
use tauri::{
    AppHandle, Emitter, EventTarget, LogicalPosition, LogicalSize, Manager, Rect, Runtime,
    UriSchemeContext, UriSchemeResponder, Url, Webview, WebviewUrl, WebviewWindowBuilder,
};
use tauri_plugin_log::log;
use tokio::sync::oneshot;
use tokio::time::{Duration, Instant, sleep, timeout};

const MAIN_LABEL: &str = "main";
pub(crate) const TAB_LABEL_PREFIX: &str = "browser-tab-";
pub const POPUP_LABEL_PREFIX: &str = "browser-popup-";
const TAB_EVENT: &str = "browser-tab-event";
#[cfg(any(target_os = "macos", windows))]
const PROFILE_IDENTIFIER: [u8; 16] =
    uuid::uuid!("90f73cc7-fd1f-48ce-bd1c-23775bb4790b").into_bytes();
const DEFAULT_EVAL_TIMEOUT_MS: u64 = 15_000;
const MAX_EVAL_TIMEOUT_MS: u64 = 120_000;
const EVAL_POLL_INTERVAL: Duration = Duration::from_millis(50);
const EVAL_CALLBACK_TIMEOUT: Duration = Duration::from_secs(5);
const STATE_POLL_INTERVAL: Duration = Duration::from_millis(150);
const STATE_READ_TIMEOUT: Duration = Duration::from_secs(1);
const SNAPSHOT_TIMEOUT: Duration = Duration::from_millis(500);
const REVEAL_TIMEOUT: Duration = Duration::from_millis(300);
const SCREENSHOT_TIMEOUT: Duration = Duration::from_secs(5);
const MAX_SCREENSHOTS: usize = 20;
const MAX_FAVICON_LENGTH: usize = 64 * 1024;

const FAVICON_SCRIPT: &str = r#"(() => {
  const pick = (selector) => document.querySelector(selector)?.href;
  return (
    pick('link[rel~="icon" i][href]') ??
    pick('link[rel~="apple-touch-icon" i][href]') ??
    new URL("/favicon.ico", location.origin).href
  );
})()"#;

#[cfg(target_os = "macos")]
const USER_AGENT: &str = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15";

#[cfg(not(windows))]
const MOBILE_USER_AGENT: &str = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";

#[cfg(windows)]
const MOBILE_USER_AGENT: &str = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36";

fn tab_user_agent(mobile: bool) -> Option<&'static str> {
    if mobile {
        return Some(MOBILE_USER_AGENT);
    }
    #[cfg(target_os = "macos")]
    return Some(USER_AGENT);
    #[cfg(not(target_os = "macos"))]
    None
}

const TAB_INIT_SCRIPT: &str = r#"
(() => {
  window.alert = () => {};
  window.confirm = () => false;
  window.prompt = () => null;

  const handleLinkClick = (event) => {
    if (event.defaultPrevented) return;
    const anchor = event
      .composedPath()
      .find((node) => node instanceof Element && node.localName === "a" && node.hasAttribute("href"));
    if (!anchor) return;
    let url;
    try {
      url = new URL(anchor.href, document.baseURI);
    } catch {
      return;
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") return;
    const target =
      anchor.getAttribute("target") ?? document.querySelector("base[target]")?.getAttribute("target");
    const isPrimary = event.type === "click" && event.button === 0;
    const isMiddle = event.type === "auxclick" && event.button === 1;
    const isModified = isPrimary && (event.metaKey || event.ctrlKey || event.shiftKey);
    if (!isMiddle && !isModified && !(isPrimary && target === "_blank")) return;
    event.preventDefault();
    window.open(url.href, "_blank");
  };

  const attach = (body) => {
    body.addEventListener("click", handleLinkClick);
    body.addEventListener("auxclick", handleLinkClick);
  };

  // Popups start on a blank document that gets replaced without running this script again.
  window.addEventListener("DOMContentLoaded", () => document.body && attach(document.body));

  if (document.body) {
    attach(document.body);
  } else {
    const observer = new MutationObserver(() => {
      if (!document.body) return;
      observer.disconnect();
      attach(document.body);
    });
    observer.observe(document, { childList: true, subtree: true });
  }
})();
"#;

struct ActiveDownload {
    url: String,
    path: PathBuf,
    cancelled: bool,
}

static DOWNLOADS: LazyLock<Mutex<Vec<ActiveDownload>>> = LazyLock::new(|| Mutex::new(Vec::new()));
static POPUP_COUNTER: AtomicU64 = AtomicU64::new(0);
static STATE_POLLER_STARTED: AtomicBool = AtomicBool::new(false);
static STATE_RESEND: AtomicBool = AtomicBool::new(false);

#[derive(Debug, Clone, Copy, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TabBounds {
    x: f64,
    y: f64,
    width: f64,
    height: f64,
    #[serde(default)]
    viewport_height: Option<f64>,
}

fn tab_rect<R: Runtime>(app: &AppHandle<R>, bounds: TabBounds) -> Rect {
    let inset = app
        .get_webview(MAIN_LABEL)
        .zip(bounds.viewport_height)
        .and_then(|(main, viewport_height)| {
            let scale = main.window().scale_factor().ok()?;
            let height = main.size().ok()?.to_logical::<f64>(scale).height;
            Some((height - viewport_height).max(0.0))
        })
        .unwrap_or(0.0);
    Rect {
        position: LogicalPosition::new(bounds.x, bounds.y + inset).into(),
        size: LogicalSize::new(bounds.width.max(1.0), bounds.height.max(1.0)).into(),
    }
}

#[derive(Debug, Clone, Default, Serialize)]
#[serde(rename_all = "camelCase")]
struct TabEvent {
    tab_id: String,
    kind: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    url: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    path: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    success: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    state: Option<NativeState>,
    #[serde(skip_serializing_if = "Option::is_none")]
    favicon: Option<String>,
}

fn emit<R: Runtime>(app: &AppHandle<R>, event: TabEvent) {
    if let Err(error) = app.emit_to(
        EventTarget::Webview {
            label: MAIN_LABEL.to_string(),
        },
        TAB_EVENT,
        event,
    ) {
        log::error!("Failed to emit browser tab event: {error}");
    }
}

fn tab_label(tab_id: &str) -> Result<String, String> {
    let valid = !tab_id.is_empty()
        && tab_id.len() <= 64
        && tab_id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_');
    if valid {
        Ok(format!("{TAB_LABEL_PREFIX}{tab_id}"))
    } else {
        Err("Invalid tab ID".to_string())
    }
}

fn get_tab<R: Runtime>(app: &AppHandle<R>, tab_id: &str) -> Result<Webview<R>, String> {
    app.get_webview(&tab_label(tab_id)?)
        .ok_or_else(|| "This tab isn't open.".to_string())
}

fn is_app_url<R: Runtime>(app: &AppHandle<R>, url: &Url) -> bool {
    let is_dev_origin = cfg!(debug_assertions)
        && app
            .config()
            .build
            .dev_url
            .as_ref()
            .is_some_and(|dev_url| dev_url.origin() == url.origin());
    is_dev_origin
        || matches!(
            url.host_str(),
            Some("tauri.localhost" | "asset.localhost" | "ipc.localhost")
        )
}

fn is_allowed_url<R: Runtime>(app: &AppHandle<R>, url: &Url) -> bool {
    match url.scheme() {
        "http" | "https" => !is_app_url(app, url),
        "about" => matches!(url.as_str(), "about:blank" | "about:srcdoc"),
        "blob" | "data" => true,
        _ => false,
    }
}

pub fn parse_tab_url<R: Runtime>(app: &AppHandle<R>, url: &str) -> Result<Url, String> {
    let parsed = Url::parse(url).map_err(|e| format!("Invalid URL: {e}"))?;
    if !matches!(parsed.scheme(), "http" | "https" | "about") || !is_allowed_url(app, &parsed) {
        return Err("Only web pages (http and https) can be opened in the browser.".to_string());
    }
    Ok(parsed)
}

fn guard_navigation<R: Runtime>(app: AppHandle<R>) -> impl Fn(&Url) -> bool + Send + 'static {
    move |url| {
        let allowed = is_allowed_url(&app, url);
        if !allowed {
            log::warn!("Blocked browser navigation to {url}");
        }
        allowed
    }
}

#[cfg(windows)]
fn guard_frames<R: Runtime>(webview: &Webview<R>) {
    let app = webview.app_handle().clone();
    native::guard_frames(webview, move |url| {
        let allowed = Url::parse(url).is_ok_and(|url| !is_app_url(&app, &url));
        if !allowed {
            log::warn!("Blocked browser frame navigation to {url}");
        }
        allowed
    });
}

async fn read_asset<R: Runtime>(
    app: &AppHandle<R>,
    path: &str,
) -> Result<(String, Vec<u8>), StatusCode> {
    let path = urlencoding::decode(path.trim_start_matches('/'))
        .map_err(|_| StatusCode::BAD_REQUEST)?
        .into_owned();
    if !app.asset_protocol_scope().is_allowed(&path) {
        log::warn!("Blocked access to asset {path}");
        return Err(StatusCode::FORBIDDEN);
    }
    let bytes = tokio::fs::read(&path)
        .await
        .map_err(|_| StatusCode::NOT_FOUND)?;
    Ok((MimeType::parse(&bytes, &path), bytes))
}

// Tauri serves its own asset protocol to every webview, which would let web pages read local files.
pub fn serve_asset<R: Runtime>(
    context: UriSchemeContext<'_, R>,
    request: tauri::http::Request<Vec<u8>>,
    responder: UriSchemeResponder,
) {
    let app = context.app_handle().clone();
    let is_main = context.webview_label() == MAIN_LABEL;
    let app_origin = request
        .headers()
        .get(header::ORIGIN)
        .filter(|origin| {
            origin
                .to_str()
                .ok()
                .and_then(|origin| Url::parse(origin).ok())
                .is_some_and(|origin| origin.scheme() == "tauri" || is_app_url(&app, &origin))
        })
        .cloned();
    tauri::async_runtime::spawn(async move {
        let asset = if is_main {
            read_asset(&app, request.uri().path()).await
        } else {
            Err(StatusCode::FORBIDDEN)
        };
        let mut response = Response::new(Vec::new());
        match asset {
            Ok((mime, bytes)) => {
                if let Some(origin) = app_origin {
                    response
                        .headers_mut()
                        .insert(header::ACCESS_CONTROL_ALLOW_ORIGIN, origin);
                }
                if let Ok(mime) = header::HeaderValue::from_str(&mime) {
                    response.headers_mut().insert(header::CONTENT_TYPE, mime);
                }
                *response.body_mut() = bytes;
            }
            Err(status) => *response.status_mut() = status,
        }
        responder.respond(response);
    });
}

fn download_handler<R: Runtime>(
    app: AppHandle<R>,
    tab_id: String,
) -> impl Fn(Webview<R>, DownloadEvent<'_>) -> bool + Send + Sync + 'static {
    move |_, event| {
        match event {
            DownloadEvent::Requested { url, destination } => {
                if let Ok(download_dir) = app.path().download_dir()
                    && destination.parent() != Some(download_dir.as_path())
                {
                    let file_name = destination
                        .file_name()
                        .map(|name| name.to_os_string())
                        .unwrap_or_else(|| "download".into());
                    *destination = download_dir.join(file_name);
                }
                if let Ok(mut downloads) = DOWNLOADS.lock() {
                    downloads.push(ActiveDownload {
                        url: url.to_string(),
                        path: destination.clone(),
                        cancelled: false,
                    });
                }
                emit(
                    &app,
                    TabEvent {
                        tab_id: tab_id.clone(),
                        kind: "downloadStarted",
                        url: Some(url.to_string()),
                        path: Some(destination.display().to_string()),
                        ..Default::default()
                    },
                );
            }
            DownloadEvent::Finished { url, path, success } => {
                let recorded = DOWNLOADS.lock().ok().and_then(|mut downloads| {
                    let index = path
                        .as_ref()
                        .and_then(|path| downloads.iter().position(|d| &d.path == path))
                        .or_else(|| downloads.iter().position(|d| d.url == url.as_str()))?;
                    Some(downloads.remove(index))
                });
                if let Some(download) = &recorded
                    && download.cancelled
                {
                    if success && let Err(error) = std::fs::remove_file(&download.path) {
                        log::warn!(
                            "Couldn't remove cancelled download {}: {error}",
                            download.path.display()
                        );
                    }
                    return true;
                }
                let path = recorded.map(|download| download.path).or(path);
                emit(
                    &app,
                    TabEvent {
                        tab_id: tab_id.clone(),
                        kind: "downloadFinished",
                        url: Some(url.to_string()),
                        path: path.map(|p| p.display().to_string()),
                        success: Some(success),
                        ..Default::default()
                    },
                );
            }
            _ => {}
        }
        true
    }
}

fn new_window_handler<R: Runtime>(
    app: AppHandle<R>,
    tab_id: String,
) -> impl Fn(Url, NewWindowFeatures) -> NewWindowResponse<R> + Send + Sync + 'static {
    move |url, features| {
        if !is_allowed_url(&app, &url) {
            return NewWindowResponse::Deny;
        }
        #[cfg(windows)]
        if adblock::should_block_popup(&url, &features) {
            return NewWindowResponse::Deny;
        }
        // Pages open a blank window to load something into it later, so they need the real window.
        if features.size().is_some() || url.scheme() == "about" {
            return open_popup(&app, &tab_id, &url, features);
        }
        emit(
            &app,
            TabEvent {
                tab_id: tab_id.clone(),
                kind: "newTab",
                url: Some(url.to_string()),
                ..Default::default()
            },
        );
        NewWindowResponse::Deny
    }
}

fn open_popup<R: Runtime>(
    app: &AppHandle<R>,
    tab_id: &str,
    url: &Url,
    features: NewWindowFeatures,
) -> NewWindowResponse<R> {
    let label = format!(
        "{POPUP_LABEL_PREFIX}{}",
        POPUP_COUNTER.fetch_add(1, Ordering::Relaxed)
    );
    let builder = WebviewWindowBuilder::new(
        app,
        label,
        WebviewUrl::External("about:blank".parse().expect("about:blank is a valid URL")),
    )
    .window_features(features)
    .title(url.host_str().unwrap_or("AgentOne"))
    .initialization_script(TAB_INIT_SCRIPT)
    .on_navigation(guard_navigation(app.clone()))
    .on_new_window(new_window_handler(app.clone(), tab_id.to_string()))
    .on_download(download_handler(app.clone(), tab_id.to_string()))
    .on_document_title_changed(|window, title| {
        let _ = window.set_title(&title);
    });

    #[cfg(target_os = "macos")]
    let builder = builder.user_agent(USER_AGENT);

    #[cfg(windows)]
    let builder = builder.profile_identifier(PROFILE_IDENTIFIER);

    match builder.build() {
        Ok(window) => {
            adblock::attach(window.as_ref());
            #[cfg(windows)]
            {
                guard_frames(window.as_ref());
                let popup = window.clone();
                native::on_close_requested(window.as_ref(), move || {
                    let _ = popup.close();
                });
            }
            NewWindowResponse::Create { window }
        }
        Err(error) => {
            log::error!("Failed to open browser popup: {error}");
            NewWindowResponse::Deny
        }
    }
}

fn tab_builder<R: Runtime>(
    app: &AppHandle<R>,
    tab_id: &str,
    label: String,
    url: Url,
    mobile: bool,
) -> Result<WebviewBuilder<R>, String> {
    let builder = WebviewBuilder::new(label, WebviewUrl::External(url))
        .initialization_script(TAB_INIT_SCRIPT)
        .on_navigation(guard_navigation(app.clone()))
        .on_new_window(new_window_handler(app.clone(), tab_id.to_string()))
        .on_download(download_handler(app.clone(), tab_id.to_string()));

    let builder = match tab_user_agent(mobile) {
        Some(agent) => builder.user_agent(agent),
        None => builder,
    };

    #[cfg(any(target_os = "macos", windows))]
    let builder = builder.profile_identifier(PROFILE_IDENTIFIER);

    #[cfg(target_os = "linux")]
    let builder = builder.data_directory(
        app.path()
            .app_local_data_dir()
            .map_err(|e| e.to_string())?
            .join("browser-profile"),
    );

    Ok(builder)
}

#[tauri::command]
pub fn browser_download_cancel(path: PathBuf) {
    if let Ok(mut downloads) = DOWNLOADS.lock()
        && let Some(download) = downloads.iter_mut().find(|d| d.path == path)
    {
        download.cancelled = true;
    }
}

#[tauri::command]
pub async fn browser_tab_create<R: Runtime>(
    app: AppHandle<R>,
    tab_id: String,
    url: String,
    bounds: TabBounds,
    visible: bool,
    mobile: Option<bool>,
) -> Result<(), String> {
    let label = tab_label(&tab_id)?;
    if app.get_webview(&label).is_some() {
        STATE_RESEND.store(true, Ordering::SeqCst);
        return Ok(());
    }
    let url = parse_tab_url(&app, &url)?;
    let window = app
        .get_window(MAIN_LABEL)
        .ok_or_else(|| "The main window isn't available.".to_string())?;
    #[cfg(windows)]
    let first_url = url.to_string();
    let builder = tab_builder(&app, &tab_id, label, url, mobile.unwrap_or(false))?;
    let rect = tab_rect(&app, bounds);
    let webview = window
        .add_child(builder, rect.position, rect.size)
        .map_err(|e| format!("Couldn't open the tab: {e}"))?;
    native::track(&webview);
    adblock::attach(&webview);
    #[cfg(windows)]
    {
        guard_frames(&webview);
        native::ensure_first_load(&webview, first_url);
        let app = app.clone();
        native::on_close_requested(&webview, move || {
            emit(
                &app,
                TabEvent {
                    tab_id: tab_id.clone(),
                    kind: "closed",
                    ..Default::default()
                },
            );
        });
    }
    start_state_poller(&app);
    if !visible {
        webview.hide().map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub async fn browser_tab_set_bounds<R: Runtime>(
    app: AppHandle<R>,
    tab_id: String,
    bounds: TabBounds,
    visible: Option<bool>,
) -> Result<(), String> {
    let webview = get_tab(&app, &tab_id)?;
    webview
        .set_bounds(tab_rect(&app, bounds))
        .map_err(|e| e.to_string())?;
    match visible {
        Some(true) => webview.show(),
        Some(false) => webview.hide(),
        None => Ok(()),
    }
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn browser_tab_set_visible<R: Runtime>(
    app: AppHandle<R>,
    tab_id: String,
    visible: bool,
) -> Result<(), String> {
    let webview = get_tab(&app, &tab_id)?;
    if visible {
        webview.show()
    } else {
        webview.hide()
    }
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn browser_tab_reveal<R: Runtime>(
    app: AppHandle<R>,
    tab_id: String,
    bounds: TabBounds,
) -> Result<(), String> {
    let webview = get_tab(&app, &tab_id)?;
    webview
        .set_bounds(tab_rect(&app, bounds))
        .map_err(|e| e.to_string())?;
    let _ = timeout(REVEAL_TIMEOUT, native::begin_reveal(&webview)).await;
    webview.show().map_err(|e| e.to_string())?;
    native::end_reveal(&webview);
    Ok(())
}

#[tauri::command]
pub async fn browser_tab_set_mobile<R: Runtime>(
    app: AppHandle<R>,
    tab_id: String,
    mobile: bool,
) -> Result<(), String> {
    native::set_user_agent(&get_tab(&app, &tab_id)?, tab_user_agent(mobile))
}

#[tauri::command]
pub async fn browser_tab_capture<R: Runtime>(
    app: AppHandle<R>,
    tab_id: String,
) -> Result<Option<String>, String> {
    use base64::Engine;

    let webview = get_tab(&app, &tab_id)?;
    let bytes = timeout(
        SNAPSHOT_TIMEOUT,
        native::snapshot(&webview, native::SnapshotSize::Logical),
    )
    .await
    .ok()
    .and_then(Result::ok)
    .flatten();
    Ok(bytes.map(|bytes| {
        format!(
            "data:image/png;base64,{}",
            base64::engine::general_purpose::STANDARD.encode(bytes)
        )
    }))
}

#[tauri::command]
pub async fn browser_tab_screenshot<R: Runtime>(
    app: AppHandle<R>,
    tab_id: String,
) -> Result<String, String> {
    let webview = get_tab(&app, &tab_id)?;
    let bytes = timeout(
        SCREENSHOT_TIMEOUT,
        native::snapshot(&webview, native::SnapshotSize::Full),
    )
    .await
    .map_err(|_| "Taking the screenshot timed out.".to_string())?
    .ok()
    .flatten()
    .ok_or_else(|| "Couldn't take a screenshot of the tab.".to_string())?;
    let dir = app
        .path()
        .app_cache_dir()
        .map_err(|e| e.to_string())?
        .join("browser-screenshots");
    tokio::fs::create_dir_all(&dir)
        .await
        .map_err(|e| e.to_string())?;
    prune_screenshots(&dir).await;
    let millis = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|elapsed| elapsed.as_millis())
        .unwrap_or_default();
    let path = dir.join(format!("{tab_id}-{millis}.png"));
    tokio::fs::write(&path, bytes)
        .await
        .map_err(|e| e.to_string())?;
    Ok(path.display().to_string())
}

async fn prune_screenshots(dir: &std::path::Path) {
    let Ok(mut entries) = tokio::fs::read_dir(dir).await else {
        return;
    };
    let mut files = Vec::new();
    while let Ok(Some(entry)) = entries.next_entry().await {
        if let Ok(modified) = entry.metadata().await.and_then(|meta| meta.modified()) {
            files.push((modified, entry.path()));
        }
    }
    if files.len() < MAX_SCREENSHOTS {
        return;
    }
    files.sort();
    for (_, path) in &files[..=files.len() - MAX_SCREENSHOTS] {
        let _ = tokio::fs::remove_file(path).await;
    }
}

#[tauri::command]
pub async fn browser_tab_navigate<R: Runtime>(
    app: AppHandle<R>,
    tab_id: String,
    url: String,
) -> Result<(), String> {
    let url = parse_tab_url(&app, &url)?;
    get_tab(&app, &tab_id)?
        .navigate(url)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn browser_tab_history<R: Runtime>(
    app: AppHandle<R>,
    tab_id: String,
    action: HistoryAction,
) -> Result<(), String> {
    native::run_history(&get_tab(&app, &tab_id)?, action)
}

#[tauri::command]
pub async fn browser_tab_close<R: Runtime>(
    app: AppHandle<R>,
    tab_id: String,
) -> Result<(), String> {
    if let Ok(webview) = get_tab(&app, &tab_id) {
        native::forget(&webview);
        webview.close().map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub async fn browser_clear_data<R: Runtime>(app: AppHandle<R>) -> Result<(), String> {
    let tabs: Vec<Webview<R>> = app
        .webviews()
        .into_iter()
        .filter(|(label, _)| label.starts_with(TAB_LABEL_PREFIX))
        .map(|(_, webview)| webview)
        .collect();

    if let Some(webview) = tabs.first() {
        webview
            .clear_all_browsing_data()
            .map_err(|e| e.to_string())?;
    } else {
        #[cfg(any(target_os = "macos", windows))]
        if app
            .fetch_profile_identifiers()
            .await
            .map_err(|e| e.to_string())?
            .contains(&PROFILE_IDENTIFIER)
        {
            app.remove_profile(PROFILE_IDENTIFIER)
                .await
                .map_err(|e| e.to_string())?;
        }
        #[cfg(target_os = "linux")]
        {
            let dir = app
                .path()
                .app_local_data_dir()
                .map_err(|e| e.to_string())?
                .join("browser-profile");
            if dir.exists() {
                std::fs::remove_dir_all(dir).map_err(|e| e.to_string())?;
            }
        }
    }

    for webview in tabs {
        let _ = webview.reload();
    }
    Ok(())
}

fn is_valid_favicon(favicon: &str) -> bool {
    favicon.len() <= MAX_FAVICON_LENGTH
        && Url::parse(favicon).is_ok_and(|url| match url.scheme() {
            "http" | "https" => true,
            "data" => url.path().starts_with("image/"),
            _ => false,
        })
}

fn emit_favicon<R: Runtime>(app: AppHandle<R>, tab_id: String, webview: Webview<R>) {
    tauri::async_runtime::spawn(async move {
        let Some(favicon) = eval_value(&webview, FAVICON_SCRIPT.to_string())
            .await
            .and_then(|value| value.as_str().map(str::to_string))
            .filter(|favicon| is_valid_favicon(favicon))
        else {
            return;
        };
        emit(
            &app,
            TabEvent {
                tab_id,
                kind: "favicon",
                favicon: Some(favicon),
                ..Default::default()
            },
        );
    });
}

#[derive(Default)]
struct PolledTab {
    state: Option<NativeState>,
    favicon_url: Option<String>,
}

fn start_state_poller<R: Runtime>(app: &AppHandle<R>) {
    if STATE_POLLER_STARTED.swap(true, Ordering::SeqCst) {
        return;
    }
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let mut polled: HashMap<String, PolledTab> = HashMap::new();
        loop {
            sleep(STATE_POLL_INTERVAL).await;
            if STATE_RESEND.swap(false, Ordering::SeqCst) {
                polled.clear();
            }
            let tabs: Vec<(String, Webview<R>)> = app
                .webviews()
                .into_iter()
                .filter_map(|(label, webview)| {
                    label
                        .strip_prefix(TAB_LABEL_PREFIX)
                        .map(|tab_id| (tab_id.to_string(), webview))
                })
                .collect();
            polled.retain(|tab_id, _| tabs.iter().any(|(id, _)| id == tab_id));

            for (tab_id, webview) in tabs {
                let Ok(Ok(state)) = timeout(STATE_READ_TIMEOUT, native::read_state(&webview)).await
                else {
                    continue;
                };
                let entry = polled.entry(tab_id.clone()).or_default();
                let is_web_page = state
                    .url
                    .as_deref()
                    .is_some_and(|url| url.starts_with("http:") || url.starts_with("https:"));
                if !state.loading && is_web_page && entry.favicon_url != state.url {
                    entry.favicon_url = state.url.clone();
                    emit_favicon(app.clone(), tab_id.clone(), webview.clone());
                }
                if entry.state.as_ref() == Some(&state) {
                    continue;
                }
                entry.state = Some(state.clone());
                emit(
                    &app,
                    TabEvent {
                        tab_id,
                        kind: "state",
                        state: Some(state),
                        ..Default::default()
                    },
                );
            }
        }
    });
}

fn eval_once<R: Runtime>(webview: &Webview<R>, script: String) -> oneshot::Receiver<String> {
    let (sender, receiver) = oneshot::channel();
    let sender = Mutex::new(Some(sender));
    let result = webview.eval_with_callback(script, move |value| {
        if let Some(sender) = sender.lock().ok().and_then(|mut s| s.take()) {
            let _ = sender.send(value);
        }
    });
    if let Err(error) = result {
        log::error!("Failed to evaluate script in browser tab: {error}");
    }
    receiver
}

async fn eval_value<R: Runtime>(webview: &Webview<R>, script: String) -> Option<serde_json::Value> {
    let raw = timeout(EVAL_CALLBACK_TIMEOUT, eval_once(webview, script))
        .await
        .ok()?
        .ok()?;
    serde_json::from_str(&raw).ok()
}

fn start_script(key: &str, body: &str) -> String {
    format!(
        r#"(() => {{
  const slot = {{ done: false }};
  Object.defineProperty(window, "{key}", {{ value: slot, configurable: true }});
  (async () => {{
{body}
  }})().then(
    (value) => {{
      slot.ok = true;
      try {{
        slot.json = JSON.stringify(value === undefined ? null : value);
      }} catch {{
        slot.json = JSON.stringify(String(value));
      }}
      slot.done = true;
    }},
    (error) => {{
      slot.ok = false;
      slot.error = String((error && error.stack) || error);
      slot.done = true;
    }},
  );
  return "started";
}})()"#
    )
}

fn poll_script(key: &str) -> String {
    format!(
        r#"(() => {{
  const slot = window["{key}"];
  if (!slot) return "missing";
  if (!slot.done) return "pending";
  delete window["{key}"];
  return JSON.stringify({{ ok: slot.ok, json: slot.json, error: slot.error }});
}})()"#
    )
}

#[derive(Deserialize)]
struct EvalSlot {
    ok: bool,
    json: Option<String>,
    error: Option<String>,
}

#[tauri::command]
pub async fn browser_tab_eval<R: Runtime>(
    app: AppHandle<R>,
    tab_id: String,
    script: String,
    timeout_ms: Option<u64>,
) -> Result<serde_json::Value, String> {
    use rand::RngExt;

    let webview = get_tab(&app, &tab_id)?;
    let key = format!("__agentOneEval{:x}", rand::rng().random::<u64>());
    let deadline = Instant::now()
        + Duration::from_millis(
            timeout_ms
                .unwrap_or(DEFAULT_EVAL_TIMEOUT_MS)
                .min(MAX_EVAL_TIMEOUT_MS),
        );

    let Ok(started) = timeout(
        EVAL_CALLBACK_TIMEOUT,
        eval_once(&webview, start_script(&key, &script)),
    )
    .await
    else {
        return Err(
            "The page isn't responding. It may be busy or showing a dialog. If this keeps happening, close the tab and open a new one."
                .to_string(),
        );
    };
    let started: Option<serde_json::Value> =
        started.ok().and_then(|raw| serde_json::from_str(&raw).ok());
    if started.as_ref().and_then(|v| v.as_str()) != Some("started") {
        return Err(
            "The script couldn't start. Check it for syntax errors, or wait for the page to finish loading."
                .to_string(),
        );
    }

    loop {
        if Instant::now() >= deadline {
            let _ = webview.eval(format!("delete window[\"{key}\"]"));
            return Err("The script timed out.".to_string());
        }
        sleep(EVAL_POLL_INTERVAL).await;
        if get_tab(&app, &tab_id).is_err() {
            return Err("The tab closed before the script finished.".to_string());
        }

        let Some(value) = eval_value(&webview, poll_script(&key)).await else {
            continue;
        };
        match value.as_str() {
            Some("pending") => continue,
            Some("missing") => {
                return Err("The page navigated away before the script finished.".to_string());
            }
            Some(raw) => {
                let slot: EvalSlot = serde_json::from_str(raw)
                    .map_err(|e| format!("Couldn't read the script result: {e}"))?;
                if !slot.ok {
                    return Err(slot
                        .error
                        .unwrap_or_else(|| "The script failed.".to_string()));
                }
                return Ok(slot
                    .json
                    .and_then(|json| serde_json::from_str(&json).ok())
                    .unwrap_or(serde_json::Value::Null));
            }
            None => continue,
        }
    }
}
