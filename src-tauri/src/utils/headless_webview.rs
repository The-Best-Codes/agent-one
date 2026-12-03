use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Arc;
use tauri::webview::PageLoadEvent;
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindowBuilder};
use tokio::sync::{Mutex, oneshot};
use tokio::time::{Duration, Instant, sleep, timeout, timeout_at};

type WebviewTimeoutHandleMap = Arc<Mutex<HashMap<String, tokio::task::JoinHandle<()>>>>;
type WebviewChannelMap = Arc<Mutex<HashMap<String, oneshot::Sender<String>>>>;

const CAPTURE_DEADLINE: Duration = Duration::from_millis(3000);
const QUIET_MS: u128 = 1000;
const PROFILE_IDENTIFIER: [u8; 16] =
    uuid::uuid!("53d6f550-e3d8-4e22-81ee-23ea03efc39a").into_bytes();

static WEBVIEW_TIMEOUTS: std::sync::LazyLock<WebviewTimeoutHandleMap> =
    std::sync::LazyLock::new(|| Arc::new(Mutex::new(HashMap::new())));

static WEBVIEW_CHANNELS: std::sync::LazyLock<WebviewChannelMap> =
    std::sync::LazyLock::new(|| Arc::new(Mutex::new(HashMap::new())));

#[derive(Debug, Serialize, Deserialize)]
pub struct WebviewFetchResult {
    pub success: bool,
    pub content: Option<String>,
    pub error: Option<String>,
    pub url: String,
    pub title: Option<String>,
}

fn generate_webview_id() -> String {
    use rand::RngExt;
    let id: u64 = rand::rng().random();
    format!("headless-webview-{}", id)
}

pub async fn webview_html_callback(webview_id: String, html: String) -> Result<(), String> {
    let mut channels = WEBVIEW_CHANNELS.lock().await;
    if let Some(sender) = channels.remove(&webview_id) {
        let _ = sender.send(html);
    }
    Ok(())
}

pub async fn create_fetch_webview(
    app: AppHandle,
    url: String,
    timeout_seconds: u64,
) -> Result<(String, oneshot::Receiver<()>), String> {
    let webview_id = generate_webview_id();
    let (loaded_sender, loaded_receiver) = oneshot::channel::<()>();
    let loaded_sender = std::sync::Mutex::new(Some(loaded_sender));

    let parsed_url = WebviewUrl::External(url.parse().map_err(|e| format!("Invalid URL: {}", e))?);

    let builder = WebviewWindowBuilder::new(&app, &webview_id, parsed_url)
        .title("URL Fetch Webview")
        .inner_size(1200.0, 800.0)
        .position(-9999.0, -9999.0)
        .resizable(false)
        .visible(false)
        .closable(false)
        .profile_identifier(PROFILE_IDENTIFIER)
        .on_page_load(move |_, payload| {
            if matches!(payload.event(), PageLoadEvent::Finished)
                && let Some(sender) = loaded_sender.lock().ok().and_then(|mut s| s.take())
            {
                let _ = sender.send(());
            }
        });

    #[cfg(target_os = "windows")]
    let builder = builder.on_new_window(|_, _| tauri::webview::NewWindowResponse::Deny);

    let _webview_window = builder
        .build()
        .map_err(|e| format!("Failed to create webview: {}", e))?;

    let cleanup_app = app.clone();
    let cleanup_id = webview_id.clone();
    let timeout_handle = tokio::spawn(async move {
        sleep(Duration::from_secs(timeout_seconds + 10)).await;
        if let Some(webview) = cleanup_app.get_webview_window(&cleanup_id) {
            let _ = webview.close();
        }
        let mut timeouts = WEBVIEW_TIMEOUTS.lock().await;
        timeouts.remove(&cleanup_id);
        let mut channels = WEBVIEW_CHANNELS.lock().await;
        channels.remove(&cleanup_id);
    });

    {
        let mut timeouts = WEBVIEW_TIMEOUTS.lock().await;
        timeouts.insert(webview_id.clone(), timeout_handle);
    }

    Ok((webview_id, loaded_receiver))
}

fn capture_script(webview_id: &str, quiet_ms: u128, budget_ms: u128) -> String {
    format!(
        r#"
        (function() {{
            try {{
                const capture = () => {{
                    const html = document.documentElement.outerHTML;
                    window.__TAURI_INTERNALS__.invoke('plugin:event|emit', {{
                        event: 'headless-webview-html',
                        payload: {{
                            webviewId: '{webview_id}',
                            html: html
                        }}
                    }}).catch(console.error);
                }};

                const handleDOMLoaded = () => {{
                    if ({quiet_ms} === 0) {{
                        capture();
                        return;
                    }}

                    let quietTimer;
                    let budgetTimer;
                    const mutations = new MutationObserver(() => restart());
                    const resources = window.PerformanceObserver
                        ? new PerformanceObserver(() => restart())
                        : null;
                    const done = () => {{
                        clearTimeout(quietTimer);
                        clearTimeout(budgetTimer);
                        mutations.disconnect();
                        resources?.disconnect();
                        capture();
                    }};
                    const restart = () => {{
                        clearTimeout(quietTimer);
                        quietTimer = setTimeout(done, {quiet_ms});
                    }};

                    mutations.observe(document.documentElement, {{
                        childList: true,
                        subtree: true,
                        characterData: true
                    }});
                    try {{
                        resources?.observe({{ type: 'resource' }});
                    }} catch {{}}
                    budgetTimer = setTimeout(done, {budget_ms});
                    restart();
                }};

                if (document.readyState === 'loading') {{
                    document.addEventListener('DOMContentLoaded', handleDOMLoaded);
                }} else {{
                    handleDOMLoaded();
                }}
            }} catch (error) {{
                window.__TAURI_INTERNALS__.invoke('plugin:event|emit', {{
                    event: 'headless-webview-html',
                    payload: {{
                        webviewId: '{webview_id}',
                        html: 'Error: ' + error.message
                    }}
                }}).catch(console.error);
            }}
        }})();
    "#
    )
}

pub async fn fetch_html_from_webview(
    app: AppHandle,
    webview_id: String,
    timeout_seconds: u64,
    page_loaded: oneshot::Receiver<()>,
) -> Result<String, String> {
    let webview = app
        .get_webview_window(&webview_id)
        .ok_or_else(|| format!("Webview '{}' not found", webview_id))?;

    let deadline = Instant::now() + CAPTURE_DEADLINE;
    let (sender, mut receiver) = oneshot::channel::<String>();

    {
        let mut channels = WEBVIEW_CHANNELS.lock().await;
        channels.insert(webview_id.clone(), sender);
    }

    if matches!(timeout_at(deadline, page_loaded).await, Ok(Ok(()))) {
        let budget_ms = deadline
            .saturating_duration_since(Instant::now())
            .as_millis();
        webview
            .eval(capture_script(&webview_id, QUIET_MS, budget_ms))
            .map_err(|e| format!("Failed to execute JavaScript: {}", e))?;

        if let Ok(result) = timeout_at(deadline, &mut receiver).await {
            return result.map_err(|_| "Failed to receive HTML content".to_string());
        }
    }

    webview
        .eval(capture_script(&webview_id, 0, 0))
        .map_err(|e| format!("Failed to execute JavaScript: {}", e))?;

    let result = timeout(Duration::from_secs(timeout_seconds), receiver)
        .await
        .map_err(|_| "Timeout waiting for HTML content".to_string())?
        .map_err(|_| "Failed to receive HTML content".to_string())?;

    Ok(result)
}

pub async fn close_webview(app: AppHandle, webview_id: String) -> Result<(), String> {
    {
        let mut timeouts = WEBVIEW_TIMEOUTS.lock().await;
        if let Some(handle) = timeouts.remove(&webview_id) {
            handle.abort();
        }
    }

    {
        let mut channels = WEBVIEW_CHANNELS.lock().await;
        channels.remove(&webview_id);
    }

    if let Some(webview) = app.get_webview_window(&webview_id) {
        webview.close().map_err(|e| e.to_string())?;
    }

    Ok(())
}

pub async fn fetch_url_with_webview(
    app: AppHandle,
    url: String,
    timeout_seconds: u64,
) -> Result<WebviewFetchResult, String> {
    let (webview_id, page_loaded) =
        match create_fetch_webview(app.clone(), url.clone(), timeout_seconds).await {
            Ok(created) => created,
            Err(e) => {
                return Ok(WebviewFetchResult {
                    success: false,
                    content: None,
                    error: Some(e),
                    url,
                    title: None,
                });
            }
        };

    let content_result = fetch_html_from_webview(
        app.clone(),
        webview_id.clone(),
        timeout_seconds,
        page_loaded,
    )
    .await;

    let _ = close_webview(app, webview_id).await;

    match content_result {
        Ok(content) => {
            let title = extract_title(&content);

            Ok(WebviewFetchResult {
                success: true,
                content: Some(content),
                error: None,
                url,
                title,
            })
        }
        Err(error) => Ok(WebviewFetchResult {
            success: false,
            content: None,
            error: Some(error),
            url,
            title: None,
        }),
    }
}

fn extract_title(html: &str) -> Option<String> {
    use regex::Regex;
    use std::sync::LazyLock;

    static TITLE_REGEX: LazyLock<Regex> =
        LazyLock::new(|| Regex::new(r"<title[^>]*>([^<]*)</title>").unwrap());

    TITLE_REGEX
        .captures(html)
        .and_then(|caps| caps.get(1))
        .map(|m| m.as_str().trim().to_string())
        .filter(|s| !s.is_empty())
}

#[tauri::command]
pub fn list_webviews(app: AppHandle) -> Result<Vec<String>, String> {
    let webviews = app.webview_windows();
    let labels: Vec<String> = webviews.keys().cloned().collect();
    Ok(labels)
}

#[tauri::command]
pub async fn force_close_webview(app: AppHandle, webview_id: String) -> Result<String, String> {
    close_webview(app, webview_id.clone()).await?;
    Ok(format!("Webview '{}' closed successfully", webview_id))
}
