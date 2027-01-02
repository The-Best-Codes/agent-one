use adblock::lists::{FilterSet, ParseOptions};
use serde::Serialize;
use std::collections::BTreeSet;
use std::path::{Path, PathBuf};
use std::sync::{Arc, LazyLock, RwLock};
use std::time::{Duration, SystemTime};
#[cfg(windows)]
use tauri::webview::NewWindowFeatures;
use tauri::{AppHandle, Manager, Runtime, Url, Webview};
use tauri_plugin_log::log;
use tokio::sync::Mutex as AsyncMutex;
use wreq::Client;

use super::TAB_LABEL_PREFIX;

const FILTER_LISTS: [(&str, &str); 2] = [
    ("easylist.txt", "https://easylist.to/easylist/easylist.txt"),
    (
        "easyprivacy.txt",
        "https://easylist.to/easylist/easyprivacy.txt",
    ),
];
const LIST_MAX_AGE: Duration = Duration::from_secs(4 * 24 * 60 * 60);
const DOWNLOAD_TIMEOUT: Duration = Duration::from_secs(30);
const MIN_LIST_LENGTH: usize = 1024;
#[cfg(any(target_os = "macos", target_os = "linux"))]
const RULES_PER_LIST: usize = 45_000;
#[cfg(any(target_os = "macos", target_os = "linux"))]
const IDENTIFIER_PREFIX: &str = "agentone-adblock-";

#[derive(Default)]
struct Config {
    enabled: bool,
    allowed_sites: BTreeSet<String>,
}

#[derive(Default)]
struct Prepared {
    lists: Option<Arc<Vec<String>>>,
    #[cfg(any(target_os = "macos", target_os = "linux"))]
    allowed_sites: Option<BTreeSet<String>>,
}

static CONFIG: LazyLock<RwLock<Config>> = LazyLock::new(|| RwLock::new(Config::default()));
static PREPARED: LazyLock<AsyncMutex<Prepared>> =
    LazyLock::new(|| AsyncMutex::new(Prepared::default()));
static READY: RwLock<bool> = RwLock::new(false);
#[cfg(windows)]
static ENGINE: RwLock<Option<Arc<adblock::Engine>>> = RwLock::new(None);

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AdBlockStatus {
    enabled: bool,
    ready: bool,
    allowed_sites: Vec<String>,
}

fn status() -> AdBlockStatus {
    let config = CONFIG.read().unwrap_or_else(|e| e.into_inner());
    AdBlockStatus {
        enabled: config.enabled,
        ready: *READY.read().unwrap_or_else(|e| e.into_inner()),
        allowed_sites: config.allowed_sites.iter().cloned().collect(),
    }
}

pub fn normalize_site(site: &str) -> Option<String> {
    let site = site.trim();
    let parsed = Url::parse(site)
        .ok()
        .filter(|url| url.has_host())
        .or_else(|| Url::parse(&format!("https://{site}")).ok())?;
    let host = parsed
        .host_str()?
        .trim_end_matches('.')
        .to_ascii_lowercase();
    let host = host.strip_prefix("www.").unwrap_or(&host);
    (!host.is_empty() && host.is_ascii()).then(|| host.to_string())
}

#[cfg(windows)]
fn is_allowed_host(host: &str, allowed_sites: &BTreeSet<String>) -> bool {
    allowed_sites.iter().any(|site| {
        host == site
            || host
                .strip_suffix(site.as_str())
                .is_some_and(|prefix| prefix.ends_with('.'))
    })
}

fn is_active() -> bool {
    CONFIG.read().is_ok_and(|config| config.enabled) && READY.read().is_ok_and(|ready| *ready)
}

fn set_ready(ready: bool) {
    if let Ok(mut current) = READY.write() {
        *current = ready;
    }
}

fn lists_dir<R: Runtime>(app: &AppHandle<R>) -> Result<PathBuf, String> {
    Ok(app
        .path()
        .app_local_data_dir()
        .map_err(|e| e.to_string())?
        .join("adblock"))
}

fn is_fresh(path: &Path) -> bool {
    std::fs::metadata(path)
        .and_then(|meta| meta.modified())
        .ok()
        .and_then(|modified| SystemTime::now().duration_since(modified).ok())
        .is_some_and(|age| age < LIST_MAX_AGE)
}

async fn download_list(client: &Client, url: &str) -> Result<String, String> {
    let response = tokio::time::timeout(DOWNLOAD_TIMEOUT, client.get(url).send())
        .await
        .map_err(|_| "timed out".to_string())?
        .map_err(|e| e.to_string())?;
    if !response.status().is_success() {
        return Err(format!("HTTP {}", response.status()));
    }
    let text = response.text().await.map_err(|e| e.to_string())?;
    if text.len() < MIN_LIST_LENGTH || !text.trim_start().starts_with('[') {
        return Err("not a filter list".to_string());
    }
    Ok(text)
}

async fn load_lists<R: Runtime>(app: &AppHandle<R>) -> Result<Vec<String>, String> {
    let dir = lists_dir(app)?.join("lists");
    tokio::fs::create_dir_all(&dir)
        .await
        .map_err(|e| e.to_string())?;
    let client = Client::builder()
        .redirect(wreq::redirect::Policy::limited(5))
        .connect_timeout(Duration::from_secs(10))
        .build()
        .map_err(|e| e.to_string())?;

    let mut lists = Vec::with_capacity(FILTER_LISTS.len());
    for (file_name, url) in FILTER_LISTS {
        let path = dir.join(file_name);
        let cached = tokio::fs::read_to_string(&path).await.ok();
        if let Some(cached) = cached.as_ref().filter(|_| is_fresh(&path)) {
            lists.push(cached.clone());
            continue;
        }
        match download_list(&client, url).await {
            Ok(text) => {
                if let Err(error) = tokio::fs::write(&path, &text).await {
                    log::warn!("Couldn't cache filter list {file_name}: {error}");
                }
                lists.push(text);
            }
            Err(error) => {
                log::warn!("Couldn't download filter list {url}: {error}");
                if let Some(cached) = cached {
                    lists.push(cached);
                }
            }
        }
    }
    if lists.is_empty() {
        return Err("Couldn't download the ad blocking filter lists.".to_string());
    }
    Ok(lists)
}

fn filter_set(lists: &[String], debug: bool) -> FilterSet {
    let mut set = FilterSet::new(debug);
    for list in lists {
        set.add_filter_list(list.clone(), ParseOptions::default());
    }
    set
}

#[cfg(any(target_os = "macos", target_os = "linux"))]
fn sort_arrays(value: &mut serde_json::Value) {
    match value {
        serde_json::Value::Array(items) => {
            items.iter_mut().for_each(sort_arrays);
            if items.iter().all(serde_json::Value::is_string) {
                items.sort_by(|a, b| a.as_str().cmp(&b.as_str()));
            }
        }
        serde_json::Value::Object(map) => map.values_mut().for_each(sort_arrays),
        _ => {}
    }
}

#[cfg(any(target_os = "macos", target_os = "linux"))]
fn stable_rules(
    rules: &[adblock::content_blocking::CbRule],
) -> Result<Vec<serde_json::Value>, String> {
    let mut keyed = rules
        .iter()
        .map(|rule| {
            let mut value = serde_json::to_value(rule).map_err(|e| e.to_string())?;
            sort_arrays(&mut value);
            Ok((value.to_string(), value))
        })
        .collect::<Result<Vec<_>, String>>()?;
    keyed.sort_by(|a, b| a.0.cmp(&b.0));
    keyed.dedup_by(|a, b| a.0 == b.0);
    Ok(keyed.into_iter().map(|(_, value)| value).collect())
}

#[cfg(any(target_os = "macos", target_os = "linux"))]
fn rule_lists(
    lists: &[String],
    allowed_sites: &BTreeSet<String>,
) -> Result<Vec<(String, String)>, String> {
    use adblock::content_blocking::{CbRule, CbType};
    use sha2::{Digest, Sha256};

    let (rules, _) = filter_set(lists, true)
        .into_content_blocking()
        .map_err(|()| "Couldn't convert the filter lists.".to_string())?;
    let (exceptions, blocks): (Vec<CbRule>, Vec<CbRule>) = rules
        .into_iter()
        .partition(|rule| rule.action.typ == CbType::IgnorePreviousRules);

    let mut tail = stable_rules(&exceptions)?;
    if !allowed_sites.is_empty() {
        tail.push(serde_json::json!({
            "trigger": {
                "url-filter": ".*",
                "if-domain": allowed_sites.iter().map(|site| format!("*{site}")).collect::<Vec<_>>(),
            },
            "action": { "type": "ignore-previous-rules" },
        }));
    }

    stable_rules(&blocks)?
        .chunks(RULES_PER_LIST)
        .map(|chunk| {
            let mut values = chunk.to_vec();
            values.extend(tail.iter().cloned());
            let json = serde_json::to_string(&values).map_err(|e| e.to_string())?;
            let hash: String = Sha256::digest(json.as_bytes())
                .iter()
                .take(12)
                .map(|byte| format!("{byte:02x}"))
                .collect();
            Ok((format!("{IDENTIFIER_PREFIX}{hash}"), json))
        })
        .collect()
}

#[cfg(any(target_os = "macos", target_os = "linux"))]
fn manifest_key(version: &str, lists: &[String], allowed_sites: &BTreeSet<String>) -> String {
    use sha2::{Digest, Sha256};

    let mut hasher = Sha256::new();
    hasher.update(format!(
        "{version}\n{RULES_PER_LIST}\n{allowed_sites:?}\n{}\n",
        lists.len()
    ));
    for list in lists {
        hasher.update((list.len() as u64).to_le_bytes());
        hasher.update(list.as_bytes());
    }
    hasher
        .finalize()
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect()
}

#[cfg(any(target_os = "macos", target_os = "linux"))]
async fn read_manifest(path: &Path, key: &str) -> Option<Vec<String>> {
    let text = tokio::fs::read_to_string(path).await.ok()?;
    let (saved_key, identifiers) = serde_json::from_str::<(String, Vec<String>)>(&text).ok()?;
    (saved_key == key && !identifiers.is_empty()).then_some(identifiers)
}

async fn prepare<R: Runtime>(app: &AppHandle<R>) -> Result<(), String> {
    let mut prepared = PREPARED.lock().await;
    let lists = match &prepared.lists {
        Some(lists) => lists.clone(),
        None => {
            let lists = Arc::new(load_lists(app).await?);
            prepared.lists = Some(lists.clone());
            lists
        }
    };

    #[cfg(any(target_os = "macos", target_os = "linux"))]
    {
        let allowed_sites = CONFIG
            .read()
            .map_err(|e| e.to_string())?
            .allowed_sites
            .clone();
        if prepared.allowed_sites.as_ref() == Some(&allowed_sites) {
            return Ok(());
        }
        let dir = lists_dir(app)?;
        let store_dir = dir.join("compiled");
        let manifest = dir.join("compiled.json");
        let version = app.package_info().version.to_string();
        let key = manifest_key(&version, &lists, &allowed_sites);
        let installed = match read_manifest(&manifest, &key).await {
            Some(identifiers) => {
                let chunks = identifiers
                    .into_iter()
                    .map(|identifier| (identifier, String::new()))
                    .collect();
                matches!(
                    platform::install(app, store_dir.clone(), chunks).await,
                    Ok(Ok(()))
                )
            }
            None => false,
        };
        if !installed {
            let sites = allowed_sites.clone();
            let chunks = tokio::task::spawn_blocking(move || rule_lists(&lists, &sites))
                .await
                .map_err(|e| e.to_string())??;
            let identifiers: Vec<String> = chunks.iter().map(|(id, _)| id.clone()).collect();
            platform::install(app, store_dir, chunks)
                .await
                .map_err(|_| "The ad blocker stopped while loading.".to_string())??;
            let saved = serde_json::to_string(&(key, identifiers)).map_err(|e| e.to_string())?;
            if let Err(error) = tokio::fs::write(&manifest, saved).await {
                log::warn!("Couldn't save the ad blocking manifest: {error}");
            }
        }
        prepared.allowed_sites = Some(allowed_sites);
    }

    #[cfg(windows)]
    {
        let missing = ENGINE.read().map_err(|e| e.to_string())?.is_none();
        if missing {
            let engine = tokio::task::spawn_blocking(move || {
                adblock::Engine::new_with_filter_set(filter_set(&lists, false))
            })
            .await
            .map_err(|e| e.to_string())?;
            *ENGINE.write().map_err(|e| e.to_string())? = Some(Arc::new(engine));
        }
    }

    #[cfg(not(any(target_os = "macos", target_os = "linux", windows)))]
    let _ = lists;

    set_ready(true);
    Ok(())
}

fn tab_webviews<R: Runtime>(app: &AppHandle<R>) -> Vec<Webview<R>> {
    app.webviews()
        .into_iter()
        .filter(|(label, _)| label.starts_with(TAB_LABEL_PREFIX))
        .map(|(_, webview)| webview)
        .collect()
}

fn apply<R: Runtime>(webview: &Webview<R>) {
    #[cfg(any(target_os = "macos", target_os = "linux"))]
    {
        let active = is_active();
        if let Err(error) = webview.with_webview(move |view| platform::apply(&view, active)) {
            log::error!("Failed to update ad blocking for a browser tab: {error}");
        }
    }
    #[cfg(not(any(target_os = "macos", target_os = "linux")))]
    let _ = webview;
}

pub fn attach<R: Runtime>(webview: &Webview<R>) {
    #[cfg(windows)]
    if let Err(error) = webview.with_webview(|view| platform::attach(&view)) {
        log::error!("Failed to start ad blocking for a browser tab: {error}");
    }
    apply(webview);
}

#[cfg(windows)]
pub fn should_block(url: &str, source_url: &str, request_type: &str) -> bool {
    if !is_active() {
        return false;
    }
    let Some(engine) = ENGINE.read().ok().and_then(|engine| engine.clone()) else {
        return false;
    };
    let source_host = Url::parse(source_url)
        .ok()
        .and_then(|url| url.host_str().map(|host| host.to_ascii_lowercase()));
    let allowed = CONFIG.read().is_ok_and(|config| {
        source_host
            .as_deref()
            .is_some_and(|host| is_allowed_host(host, &config.allowed_sites))
    });
    if allowed {
        return false;
    }
    let source_url = if source_host.is_some() {
        source_url
    } else {
        ""
    };
    adblock::request::Request::new(url, source_url, request_type, "GET")
        .is_ok_and(|request| engine.check_network_request(&request).should_block())
}

#[cfg(windows)]
pub fn should_block_popup(url: &Url, features: &NewWindowFeatures) -> bool {
    platform::opener_url(features)
        .is_some_and(|source_url| should_block(url.as_str(), &source_url, "popup"))
}

#[tauri::command]
pub async fn browser_adblock_configure<R: Runtime>(
    app: AppHandle<R>,
    enabled: bool,
    allowed_sites: Vec<String>,
) -> Result<AdBlockStatus, String> {
    {
        let mut config = CONFIG.write().map_err(|e| e.to_string())?;
        config.enabled = enabled;
        config.allowed_sites = allowed_sites
            .iter()
            .filter_map(|site| normalize_site(site))
            .collect();
    }
    let result = if enabled { prepare(&app).await } else { Ok(()) };
    for webview in tab_webviews(&app) {
        apply(&webview);
    }
    result.map(|()| status())
}

#[cfg(target_os = "macos")]
mod platform {
    use super::IDENTIFIER_PREFIX;
    use block2::RcBlock;
    use objc2::MainThreadMarker;
    use objc2::rc::Retained;
    use objc2_foundation::{NSArray, NSError, NSString};
    use objc2_web_kit::{WKContentRuleList, WKContentRuleListStore, WKWebView};
    use std::cell::{Cell, RefCell};
    use std::collections::HashSet;
    use std::path::PathBuf;
    use std::rc::Rc;
    use tauri::webview::PlatformWebview;
    use tauri::{AppHandle, Runtime};
    use tokio::sync::oneshot;

    type InstallResult = Result<(), String>;

    thread_local! {
        static LISTS: RefCell<Vec<Retained<WKContentRuleList>>> = const { RefCell::new(Vec::new()) };
    }

    pub fn apply(platform: &PlatformWebview, active: bool) {
        let view = unsafe { &*platform.inner().cast::<WKWebView>() };
        let controller = unsafe { view.configuration().userContentController() };
        unsafe { controller.removeAllContentRuleLists() };
        if active {
            LISTS.with_borrow(|lists| {
                for list in lists {
                    unsafe { controller.addContentRuleList(list) };
                }
            });
        }
    }

    struct Pending {
        lists: RefCell<Vec<Option<Retained<WKContentRuleList>>>>,
        remaining: Cell<usize>,
        error: RefCell<Option<String>>,
        sender: Cell<Option<oneshot::Sender<InstallResult>>>,
    }

    impl Pending {
        fn finish(&self, index: usize, result: Result<Retained<WKContentRuleList>, String>) {
            match result {
                Ok(list) => self.lists.borrow_mut()[index] = Some(list),
                Err(error) => {
                    self.error.borrow_mut().get_or_insert(error);
                }
            }
            let remaining = self.remaining.get().saturating_sub(1);
            self.remaining.set(remaining);
            if remaining == 0 {
                self.complete();
            }
        }

        fn complete(&self) {
            let result = match self.error.take() {
                Some(error) => Err(error),
                None => {
                    let lists = self.lists.take().into_iter().flatten().collect();
                    LISTS.set(lists);
                    Ok(())
                }
            };
            if let Some(sender) = self.sender.take() {
                let _ = sender.send(result);
            }
        }
    }

    fn describe(error: *mut NSError) -> String {
        unsafe { error.as_ref() }
            .map(|error| error.localizedDescription().to_string())
            .unwrap_or_else(|| "Couldn't compile the ad blocking rules.".to_string())
    }

    fn remove_stale(store: &Retained<WKContentRuleListStore>, keep: HashSet<String>) {
        let target = store.clone();
        let handler = RcBlock::new(move |identifiers: *mut NSArray<NSString>| {
            let Some(identifiers) = (unsafe { identifiers.as_ref() }) else {
                return;
            };
            for index in 0..identifiers.count() {
                let identifier = identifiers.objectAtIndex(index);
                let name = identifier.to_string();
                if name.starts_with(IDENTIFIER_PREFIX) && !keep.contains(&name) {
                    let removed = RcBlock::new(|_: *mut NSError| {});
                    unsafe {
                        target.removeContentRuleListForIdentifier_completionHandler(
                            Some(&identifier),
                            Some(&removed),
                        )
                    };
                }
            }
        });
        unsafe { store.getAvailableContentRuleListIdentifiers(Some(&handler)) };
    }

    fn install_on_main(chunks: Vec<(String, String)>, sender: oneshot::Sender<InstallResult>) {
        let Some(mtm) = MainThreadMarker::new() else {
            let _ = sender.send(Err("Ad blocking must load on the main thread.".to_string()));
            return;
        };
        let Some(store) = (unsafe { WKContentRuleListStore::defaultStore(mtm) }) else {
            let _ = sender.send(Err("WebKit's content blocker isn't available.".to_string()));
            return;
        };
        remove_stale(&store, chunks.iter().map(|(id, _)| id.clone()).collect());

        let pending = Rc::new(Pending {
            lists: RefCell::new(vec![None; chunks.len()]),
            remaining: Cell::new(chunks.len()),
            error: RefCell::new(None),
            sender: Cell::new(Some(sender)),
        });
        if chunks.is_empty() {
            pending.complete();
            return;
        }

        for (index, (identifier, json)) in chunks.into_iter().enumerate() {
            let name = NSString::from_str(&identifier);
            let compile_store = store.clone();
            let lookup_pending = pending.clone();
            let lookup = RcBlock::new(move |list: *mut WKContentRuleList, _: *mut NSError| {
                if let Some(list) = unsafe { Retained::retain(list) } {
                    lookup_pending.finish(index, Ok(list));
                    return;
                }
                let compile_pending = lookup_pending.clone();
                let compiled =
                    RcBlock::new(move |list: *mut WKContentRuleList, error: *mut NSError| {
                        let result =
                            unsafe { Retained::retain(list) }.ok_or_else(|| describe(error));
                        compile_pending.finish(index, result);
                    });
                unsafe {
                    compile_store
                        .compileContentRuleListForIdentifier_encodedContentRuleList_completionHandler(
                            Some(&NSString::from_str(&identifier)),
                            Some(&NSString::from_str(&json)),
                            Some(&compiled),
                        )
                };
            });
            unsafe {
                store.lookUpContentRuleListForIdentifier_completionHandler(
                    Some(&name),
                    Some(&lookup),
                )
            };
        }
    }

    pub fn install<R: Runtime>(
        app: &AppHandle<R>,
        _store_dir: PathBuf,
        chunks: Vec<(String, String)>,
    ) -> oneshot::Receiver<InstallResult> {
        let (sender, receiver) = oneshot::channel();
        if let Err(error) = app.run_on_main_thread(move || install_on_main(chunks, sender)) {
            tauri_plugin_log::log::error!("Failed to load ad blocking rules: {error}");
        }
        receiver
    }
}

#[cfg(target_os = "linux")]
mod platform {
    use super::IDENTIFIER_PREFIX;
    use std::cell::{Cell, RefCell};
    use std::collections::HashSet;
    use std::ffi::{CStr, CString};
    use std::path::{Path, PathBuf};
    use std::ptr;
    use std::rc::Rc;
    use tauri::webview::PlatformWebview;
    use tauri::{AppHandle, Runtime};
    use tokio::sync::oneshot;
    use webkit2gtk::glib::translate::ToGlibPtr;
    use webkit2gtk::{WebViewExt, ffi, gio, glib};

    type InstallResult = Result<(), String>;
    type Store = *mut ffi::WebKitUserContentFilterStore;
    type ObjectPtr = *mut glib::gobject_ffi::GObject;
    type AsyncResult = *mut gio::ffi::GAsyncResult;

    struct Filter(*mut ffi::WebKitUserContentFilter);

    impl Drop for Filter {
        fn drop(&mut self) {
            unsafe { ffi::webkit_user_content_filter_unref(self.0) };
        }
    }

    thread_local! {
        static FILTERS: RefCell<Vec<Rc<Filter>>> = const { RefCell::new(Vec::new()) };
        static STORE: Cell<Store> = const { Cell::new(ptr::null_mut()) };
    }

    pub fn apply(platform: &PlatformWebview, active: bool) {
        let Some(manager) = platform.inner().user_content_manager() else {
            return;
        };
        let manager: *mut ffi::WebKitUserContentManager = manager.to_glib_none().0;
        unsafe { ffi::webkit_user_content_manager_remove_all_filters(manager) };
        if active {
            FILTERS.with_borrow(|filters| {
                for filter in filters {
                    unsafe { ffi::webkit_user_content_manager_add_filter(manager, filter.0) };
                }
            });
        }
    }

    struct Pending {
        filters: RefCell<Vec<Option<Rc<Filter>>>>,
        remaining: Cell<usize>,
        error: RefCell<Option<String>>,
        sender: Cell<Option<oneshot::Sender<InstallResult>>>,
    }

    impl Pending {
        fn finish(&self, index: usize, result: Result<Filter, String>) {
            match result {
                Ok(filter) => self.filters.borrow_mut()[index] = Some(Rc::new(filter)),
                Err(error) => {
                    self.error.borrow_mut().get_or_insert(error);
                }
            }
            let remaining = self.remaining.get().saturating_sub(1);
            self.remaining.set(remaining);
            if remaining == 0 {
                self.complete();
            }
        }

        fn complete(&self) {
            let result = match self.error.take() {
                Some(error) => Err(error),
                None => {
                    let filters = self.filters.take().into_iter().flatten().collect();
                    FILTERS.set(filters);
                    Ok(())
                }
            };
            if let Some(sender) = self.sender.take() {
                let _ = sender.send(result);
            }
        }
    }

    struct Job {
        pending: Rc<Pending>,
        index: usize,
        identifier: CString,
        source: glib::Bytes,
    }

    fn take_error(error: *mut glib::ffi::GError) -> String {
        if error.is_null() {
            return "Couldn't compile the ad blocking rules.".to_string();
        }
        let message = unsafe { CStr::from_ptr((*error).message) }
            .to_string_lossy()
            .into_owned();
        unsafe { glib::ffi::g_error_free(error) };
        message
    }

    unsafe extern "C" fn saved(source: ObjectPtr, result: AsyncResult, data: glib::ffi::gpointer) {
        let job = unsafe { Box::from_raw(data.cast::<Job>()) };
        let mut error = ptr::null_mut();
        let filter = unsafe {
            ffi::webkit_user_content_filter_store_save_finish(source.cast(), result, &mut error)
        };
        let result = if filter.is_null() {
            Err(take_error(error))
        } else {
            Ok(Filter(filter))
        };
        job.pending.finish(job.index, result);
    }

    unsafe extern "C" fn loaded(source: ObjectPtr, result: AsyncResult, data: glib::ffi::gpointer) {
        let job = unsafe { Box::from_raw(data.cast::<Job>()) };
        let mut error = ptr::null_mut();
        let filter = unsafe {
            ffi::webkit_user_content_filter_store_load_finish(source.cast(), result, &mut error)
        };
        if !filter.is_null() {
            job.pending.finish(job.index, Ok(Filter(filter)));
            return;
        }
        if !error.is_null() {
            unsafe { glib::ffi::g_error_free(error) };
        }
        let identifier = job.identifier.as_ptr();
        let bytes: *const glib::ffi::GBytes = job.source.to_glib_none().0;
        unsafe {
            ffi::webkit_user_content_filter_store_save(
                source.cast(),
                identifier,
                bytes.cast_mut(),
                ptr::null_mut(),
                Some(saved),
                Box::into_raw(job).cast(),
            )
        };
    }

    unsafe extern "C" fn listed(source: ObjectPtr, result: AsyncResult, data: glib::ffi::gpointer) {
        let keep = unsafe { Box::from_raw(data.cast::<HashSet<String>>()) };
        let identifiers = unsafe {
            ffi::webkit_user_content_filter_store_fetch_identifiers_finish(source.cast(), result)
        };
        if identifiers.is_null() {
            return;
        }
        let mut cursor = identifiers;
        while !unsafe { *cursor }.is_null() {
            let name = unsafe { CStr::from_ptr(*cursor) }.to_string_lossy();
            if name.starts_with(IDENTIFIER_PREFIX) && !keep.contains(name.as_ref()) {
                unsafe {
                    ffi::webkit_user_content_filter_store_remove(
                        source.cast(),
                        *cursor,
                        ptr::null_mut(),
                        None,
                        ptr::null_mut(),
                    )
                };
            }
            cursor = unsafe { cursor.add(1) };
        }
        unsafe { glib::ffi::g_strfreev(identifiers) };
    }

    fn store(dir: &Path) -> Result<Store, String> {
        let existing = STORE.get();
        if !existing.is_null() {
            return Ok(existing);
        }
        std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
        let path = CString::new(dir.to_string_lossy().into_owned()).map_err(|e| e.to_string())?;
        let store = unsafe { ffi::webkit_user_content_filter_store_new(path.as_ptr()) };
        if store.is_null() {
            return Err("WebKit's content blocker isn't available.".to_string());
        }
        STORE.set(store);
        Ok(store)
    }

    fn install_on_main(
        dir: PathBuf,
        chunks: Vec<(String, String)>,
        sender: oneshot::Sender<InstallResult>,
    ) {
        let store = match store(&dir) {
            Ok(store) => store,
            Err(error) => {
                let _ = sender.send(Err(error));
                return;
            }
        };
        let keep: HashSet<String> = chunks.iter().map(|(id, _)| id.clone()).collect();
        unsafe {
            ffi::webkit_user_content_filter_store_fetch_identifiers(
                store,
                ptr::null_mut(),
                Some(listed),
                Box::into_raw(Box::new(keep)).cast(),
            )
        };

        let pending = Rc::new(Pending {
            filters: RefCell::new((0..chunks.len()).map(|_| None).collect()),
            remaining: Cell::new(chunks.len()),
            error: RefCell::new(None),
            sender: Cell::new(Some(sender)),
        });
        if chunks.is_empty() {
            pending.complete();
            return;
        }

        for (index, (identifier, json)) in chunks.into_iter().enumerate() {
            let Ok(identifier) = CString::new(identifier) else {
                pending.finish(index, Err("Invalid rule list identifier.".to_string()));
                continue;
            };
            let job = Box::new(Job {
                pending: pending.clone(),
                index,
                identifier,
                source: glib::Bytes::from_owned(json.into_bytes()),
            });
            let identifier = job.identifier.as_ptr();
            unsafe {
                ffi::webkit_user_content_filter_store_load(
                    store,
                    identifier,
                    ptr::null_mut(),
                    Some(loaded),
                    Box::into_raw(job).cast(),
                )
            };
        }
    }

    pub fn install<R: Runtime>(
        app: &AppHandle<R>,
        store_dir: PathBuf,
        chunks: Vec<(String, String)>,
    ) -> oneshot::Receiver<InstallResult> {
        let (sender, receiver) = oneshot::channel();
        if let Err(error) =
            app.run_on_main_thread(move || install_on_main(store_dir, chunks, sender))
        {
            tauri_plugin_log::log::error!("Failed to load ad blocking rules: {error}");
        }
        receiver
    }
}

#[cfg(windows)]
mod platform {
    use std::cell::RefCell;
    use std::rc::Rc;
    use tauri::webview::{NewWindowFeatures, PlatformWebview};
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        COREWEBVIEW2_WEB_RESOURCE_CONTEXT, COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL,
        COREWEBVIEW2_WEB_RESOURCE_CONTEXT_DOCUMENT, COREWEBVIEW2_WEB_RESOURCE_CONTEXT_FETCH,
        COREWEBVIEW2_WEB_RESOURCE_CONTEXT_FONT, COREWEBVIEW2_WEB_RESOURCE_CONTEXT_IMAGE,
        COREWEBVIEW2_WEB_RESOURCE_CONTEXT_MEDIA, COREWEBVIEW2_WEB_RESOURCE_CONTEXT_PING,
        COREWEBVIEW2_WEB_RESOURCE_CONTEXT_SCRIPT, COREWEBVIEW2_WEB_RESOURCE_CONTEXT_STYLESHEET,
        COREWEBVIEW2_WEB_RESOURCE_CONTEXT_WEBSOCKET,
        COREWEBVIEW2_WEB_RESOURCE_CONTEXT_XML_HTTP_REQUEST,
        COREWEBVIEW2_WEB_RESOURCE_REQUEST_SOURCE_KINDS_ALL, ICoreWebView2_2, ICoreWebView2_22,
    };
    use webview2_com::{
        NavigationStartingEventHandler, WebResourceRequestedEventHandler, take_pwstr,
    };
    use windows::Win32::System::Com::IStream;
    use windows::core::{HSTRING, Interface, PWSTR};

    const REQUEST_TYPES: [(COREWEBVIEW2_WEB_RESOURCE_CONTEXT, &str); 10] = [
        (COREWEBVIEW2_WEB_RESOURCE_CONTEXT_SCRIPT, "script"),
        (COREWEBVIEW2_WEB_RESOURCE_CONTEXT_IMAGE, "image"),
        (COREWEBVIEW2_WEB_RESOURCE_CONTEXT_STYLESHEET, "stylesheet"),
        (COREWEBVIEW2_WEB_RESOURCE_CONTEXT_FONT, "font"),
        (COREWEBVIEW2_WEB_RESOURCE_CONTEXT_MEDIA, "media"),
        (
            COREWEBVIEW2_WEB_RESOURCE_CONTEXT_XML_HTTP_REQUEST,
            "xmlhttprequest",
        ),
        (COREWEBVIEW2_WEB_RESOURCE_CONTEXT_FETCH, "xmlhttprequest"),
        (COREWEBVIEW2_WEB_RESOURCE_CONTEXT_WEBSOCKET, "websocket"),
        (COREWEBVIEW2_WEB_RESOURCE_CONTEXT_PING, "ping"),
        (COREWEBVIEW2_WEB_RESOURCE_CONTEXT_DOCUMENT, "subdocument"),
    ];

    fn read_string(read: impl FnOnce(*mut PWSTR) -> windows::core::Result<()>) -> Option<String> {
        let mut value = PWSTR::null();
        read(&mut value).ok()?;
        Some(take_pwstr(value))
    }

    pub fn opener_url(features: &NewWindowFeatures) -> Option<String> {
        read_string(|value| unsafe { features.opener().webview.Source(value) })
    }

    pub fn attach(platform: &PlatformWebview) {
        let Some(core) = (unsafe { platform.controller().CoreWebView2() }).ok() else {
            return;
        };
        let Some(environment) = core
            .cast::<ICoreWebView2_2>()
            .and_then(|core| unsafe { core.Environment() })
            .ok()
        else {
            return;
        };
        let filter = HSTRING::from("*");
        unsafe {
            let registered = core.cast::<ICoreWebView2_22>().and_then(|core| {
                core.AddWebResourceRequestedFilterWithRequestSourceKinds(
                    &filter,
                    COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL,
                    COREWEBVIEW2_WEB_RESOURCE_REQUEST_SOURCE_KINDS_ALL,
                )
            });
            if registered.is_err() {
                let _ = core
                    .AddWebResourceRequestedFilter(&filter, COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL);
            }
        }

        let navigation: Rc<RefCell<Option<String>>> = Rc::new(RefCell::new(None));
        let started = navigation.clone();
        let mut token = 0i64;
        unsafe {
            let _ = core.add_NavigationStarting(
                &NavigationStartingEventHandler::create(Box::new(move |_, args| {
                    if let Some(args) = args {
                        *started.borrow_mut() = read_string(|value| args.Uri(value));
                    }
                    Ok(())
                })),
                &mut token,
            );
            let _ = core.add_WebResourceRequested(
                &WebResourceRequestedEventHandler::create(Box::new(move |sender, args| {
                    let (Some(sender), Some(args)) = (sender, args) else {
                        return Ok(());
                    };
                    let request = args.Request()?;
                    let Some(url) = read_string(|value| request.Uri(value)) else {
                        return Ok(());
                    };
                    let mut context = COREWEBVIEW2_WEB_RESOURCE_CONTEXT::default();
                    args.ResourceContext(&mut context)?;
                    if context == COREWEBVIEW2_WEB_RESOURCE_CONTEXT_DOCUMENT
                        && navigation.borrow().as_deref() == Some(url.as_str())
                    {
                        return Ok(());
                    }
                    let source = read_string(|value| sender.Source(value)).unwrap_or_default();
                    let request_type = REQUEST_TYPES
                        .iter()
                        .find(|(candidate, _)| *candidate == context)
                        .map_or("other", |(_, name)| *name);
                    if super::should_block(&url, &source, request_type) {
                        let response = environment.CreateWebResourceResponse(
                            None::<&IStream>,
                            403,
                            &HSTRING::from("Blocked"),
                            &HSTRING::new(),
                        )?;
                        args.SetResponse(&response)?;
                    }
                    Ok(())
                })),
                &mut token,
            );
        }
    }
}
