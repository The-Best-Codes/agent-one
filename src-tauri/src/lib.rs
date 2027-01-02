use tauri::{Listener, Manager};
use tauri_plugin_log::{FileOpenStrategy, RotationStrategy, Target, TargetKind, log::LevelFilter};

const LOG_FILE_NAME: &str = "agent-one-logs";
const LOG_LEVEL_ENV: &str = "AGENT_ONE_LOG_LEVEL";

fn log_level() -> LevelFilter {
    let default = if cfg!(debug_assertions) {
        LevelFilter::Trace
    } else {
        LevelFilter::Info
    };

    match std::env::var(LOG_LEVEL_ENV) {
        Ok(value) => value.parse().unwrap_or_else(|_| {
            eprintln!("Invalid {LOG_LEVEL_ENV} value \"{value}\", using {default}");
            default
        }),
        Err(_) => default,
    }
}

#[cfg(not(any(target_os = "android", target_os = "ios")))]
mod browser;
#[cfg(not(any(target_os = "android", target_os = "ios")))]
mod computer_use;
#[cfg(not(any(target_os = "android", target_os = "ios")))]
mod dictation;
mod encrypted_sync;
mod keyring;
mod mcp_auth;
#[cfg(not(any(target_os = "android", target_os = "ios")))]
mod terminal;
mod tools;
mod utils;

#[cfg(not(any(target_os = "android", target_os = "ios")))]
fn focus_main_window<R: tauri::Runtime>(app: &tauri::AppHandle<R>) {
    if let Some(main_window) = app.get_window("main") {
        let _ = main_window.unminimize();
        let _ = main_window.show();
        let _ = main_window.set_focus();
    }
}

fn main_webview_only<R: tauri::Runtime>(
    handler: impl Fn(tauri::ipc::Invoke<R>) -> bool + Send + Sync + 'static,
) -> impl Fn(tauri::ipc::Invoke<R>) -> bool + Send + Sync + 'static {
    move |invoke| {
        if invoke.message.webview_ref().label() == "main" {
            return handler(invoke);
        }
        invoke
            .resolver
            .reject("This command is only available in the main webview");
        true
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    if let Err(error) = fix_path_env::fix() {
        eprintln!("Failed to initialize executable PATH: {error}");
    }

    let mut builder = tauri::Builder::default();

    // Single instance plugin should be the first plugin registered
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, args, cwd| {
            println!("New instance started, args: {:?}", args);

            utils::mcpb::queue_opened(
                app,
                utils::mcpb::paths_from_args(&args, std::path::Path::new(&cwd)),
            );

            if args.len() > 1 {
                let deep_link = &args[1];
                if deep_link.starts_with("agent-one://") {
                    println!("Deep link detected: {}", deep_link);
                    focus_main_window(app);
                    return;
                }
            }

            focus_main_window(app);
        }));
    }

    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        builder = builder
            .plugin(tauri_plugin_global_shortcut::Builder::new().build())
            .on_permission_request(dictation::handle_permission_request)
            .manage(dictation::live::LiveDictation::default())
            .manage(utils::mcpb::OpenedBundles::default());
    }

    let mut builder = builder
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_os::init())
        .plugin(tauri_plugin_process::init());

    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        builder = builder
            .plugin(tauri_plugin_updater::Builder::new().build())
            .plugin(
                tauri_plugin_window_state::Builder::new()
                    .with_filter(|label| {
                        !label.starts_with("headless-webview-")
                            && !label.starts_with(browser::POPUP_LABEL_PREFIX)
                    })
                    .build(),
            );
    }

    builder
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_websocket::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations(
                    "sqlite:agent-one.db",
                    vec![
                        tauri_plugin_sql::Migration {
                            version: 1,
                            description: "create_initial_tables",
                            sql: include_str!("../migrations/0001_create_tables.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 2,
                            description: "add_chat_usage_columns",
                            sql: include_str!("../migrations/0002_add_chat_usage_columns.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 3,
                            description: "add_secure_secret_fallback",
                            sql: include_str!("../migrations/0003_add_secure_secret_fallback.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 4,
                            description: "add_chat_fts",
                            sql: include_str!("../migrations/0004_add_chat_fts.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 5,
                            description: "remove_chat_usage_columns",
                            sql: include_str!("../migrations/0005_remove_chat_usage_columns.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 6,
                            description: "add_chat_timestamps",
                            sql: include_str!("../migrations/0006_add_chat_timestamps.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 7,
                            description: "add_scheduled_agent_chat_metadata",
                            sql: include_str!(
                                "../migrations/0007_add_scheduled_agent_chat_metadata.sql"
                            ),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 8,
                            description: "add_chat_last_message_timestamp",
                            sql: include_str!(
                                "../migrations/0008_add_chat_last_message_timestamp.sql"
                            ),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 9,
                            description: "add_projects",
                            sql: include_str!("../migrations/0009_add_projects.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 10,
                            description: "add_project_skills_folders",
                            sql: include_str!("../migrations/0010_add_project_skills_folders.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 11,
                            description: "add_chat_sync",
                            sql: include_str!("../migrations/0011_add_chat_sync.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 12,
                            description: "add_chat_sync_opted_out",
                            sql: include_str!("../migrations/0012_add_chat_sync_opted_out.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                    ],
                )
                .build(),
        )
        .plugin(tauri_plugin_opener::init())
        .plugin(
            tauri_plugin_log::Builder::new()
                .level(log_level())
                .level_for("h2", LevelFilter::Info)
                .level_for("hyper", LevelFilter::Info)
                .level_for("hyper_util", LevelFilter::Info)
                .level_for("reqwest", LevelFilter::Info)
                .level_for("rustls", LevelFilter::Info)
                .level_for("tracing", LevelFilter::Info)
                .clear_targets()
                .target(Target::new(TargetKind::LogDir {
                    file_name: Some(LOG_FILE_NAME.to_string()),
                }))
                .max_file_size(1024 * 1024)
                .rotation_strategy(RotationStrategy::KeepSome(100))
                .file_open_strategy(FileOpenStrategy::Rotate)
                .build(),
        )
        .register_asynchronous_uri_scheme_protocol("asset", browser::serve_asset)
        .setup(|app| {
            use tauri_plugin_deep_link::DeepLinkExt;

            keyring::initialize_keyring_store(app.handle())?;
            utils::cron::configure_native_cron();

            #[cfg(target_os = "linux")]
            dictation::enable_microphone(app.handle());

            #[cfg(any(target_os = "linux", windows))]
            {
                if let Err(e) = app.deep_link().register_all() {
                    eprintln!("Failed to register deep link schemes: {}", e);
                }
            }

            app.deep_link().on_open_url(|event| {
                println!("Deep link opened: {:?}", event.urls());
            });

            #[cfg(any(target_os = "linux", windows))]
            if let Ok(cwd) = std::env::current_dir() {
                let args: Vec<String> = std::env::args().collect();
                utils::mcpb::queue_opened(app.handle(), utils::mcpb::paths_from_args(&args, &cwd));
            }

            #[cfg(not(any(target_os = "android", target_os = "ios")))]
            {
                use tauri_plugin_notification::NotificationExt;

                let handle = app.handle().clone();
                app.notification().on_action(move |action| {
                    if action.action_id() == "tap" {
                        focus_main_window(&handle);
                    }
                })?;
            }

            app.manage(encrypted_sync::EncryptedSyncState::default());

            app.manage(mcp_auth::AuthCancellationState(std::sync::Arc::new(
                tokio::sync::Mutex::new(std::collections::HashMap::new()),
            )));

            #[cfg(not(any(target_os = "android", target_os = "ios")))]
            app.listen_any("headless-webview-html", |event| {
                #[derive(serde::Deserialize)]
                #[serde(rename_all = "camelCase")]
                struct Payload {
                    webview_id: String,
                    html: String,
                }

                match serde_json::from_str::<Payload>(event.payload()) {
                    Ok(payload) => {
                        tauri::async_runtime::spawn(utils::webview_html_callback(
                            payload.webview_id,
                            payload.html,
                        ));
                    }
                    Err(error) => eprintln!("Invalid headless webview HTML event: {error}"),
                }
            });

            Ok(())
        })
        .invoke_handler(main_webview_only({
            #[cfg(not(any(target_os = "android", target_os = "ios")))]
            {
                tauri::generate_handler![
                    tools::get_url_content,
                    tools::web_search,
                    utils::is_update_managed_externally,
                    utils::can_install_update_in_background,
                    utils::device_display_name,
                    utils::open_notification_settings,
                    utils::copy_file_to_clipboard,
                    utils::list_project_files,
                    utils::list_crons,
                    utils::create_cron,
                    utils::update_cron,
                    utils::set_cron_enabled,
                    utils::delete_cron,
                    utils::get_cron_invocation,
                    utils::list_scheduled_agents,
                    utils::create_scheduled_agent,
                    utils::update_scheduled_agent,
                    utils::set_scheduled_agent_enabled,
                    utils::delete_scheduled_agent,
                    utils::list_webviews,
                    utils::force_close_webview,
                    browser::browser_tab_create,
                    browser::browser_tab_set_bounds,
                    browser::browser_tab_set_visible,
                    browser::browser_tab_capture,
                    browser::browser_tab_screenshot,
                    browser::browser_tab_reveal,
                    browser::browser_tab_set_mobile,
                    browser::browser_tab_navigate,
                    browser::browser_tab_history,
                    browser::browser_tab_close,
                    browser::browser_tab_eval,
                    browser::browser_clear_data,
                    browser::browser_download_cancel,
                    browser::adblock::browser_adblock_configure,
                    terminal::terminal_open,
                    terminal::terminal_write,
                    terminal::terminal_ack,
                    terminal::terminal_resize,
                    terminal::terminal_close,
                    computer_use::computer_use_permissions,
                    computer_use::computer_use_request_permission,
                    computer_use::computer_use_list_apps,
                    computer_use::computer_use_search_installed_apps,
                    computer_use::computer_use_get_state,
                    computer_use::computer_use_act,
                    dictation::live::dictation_live,
                    dictation::live::dictation_live_push,
                    dictation::live::dictation_live_stop,
                    utils::mcpb::mcpb_read,
                    utils::mcpb::mcpb_install,
                    utils::mcpb::mcpb_remove,
                    utils::mcpb::mcpb_take_opened,
                    utils::plugins::plugin_prepare,
                    utils::plugins::plugin_commit,
                    utils::plugins::plugin_discard,
                    utils::plugins::plugin_remove,
                    keyring::storage_get_item,
                    keyring::storage_set_item,
                    keyring::storage_remove_item,
                    keyring::storage_has_item,
                    encrypted_sync::encrypted_sync_create_vault,
                    encrypted_sync::encrypted_sync_unlock,
                    encrypted_sync::encrypted_sync_lock,
                    encrypted_sync::encrypted_sync_vault_id,
                    encrypted_sync::encrypted_sync_seal,
                    encrypted_sync::encrypted_sync_open,
                    mcp_auth::mcp_authenticate,
                    mcp_auth::mcp_cancel_auth,
                    mcp_auth::mcp_get_token,
                    mcp_auth::mcp_logout,
                    mcp_auth::mcp_check_oauth_support,
                    mcp_auth::mcp_get_oauth_client,
                    mcp_auth::mcp_set_oauth_client,
                ]
            }
            #[cfg(any(target_os = "android", target_os = "ios"))]
            {
                tauri::generate_handler![
                    tools::get_url_content,
                    tools::web_search,
                    utils::is_update_managed_externally,
                    utils::can_install_update_in_background,
                    utils::device_display_name,
                    utils::list_project_files,
                    keyring::storage_get_item,
                    keyring::storage_set_item,
                    keyring::storage_remove_item,
                    keyring::storage_has_item,
                    encrypted_sync::encrypted_sync_create_vault,
                    encrypted_sync::encrypted_sync_unlock,
                    encrypted_sync::encrypted_sync_lock,
                    encrypted_sync::encrypted_sync_vault_id,
                    encrypted_sync::encrypted_sync_seal,
                    encrypted_sync::encrypted_sync_open,
                    mcp_auth::mcp_authenticate,
                    mcp_auth::mcp_cancel_auth,
                    mcp_auth::mcp_get_token,
                    mcp_auth::mcp_logout,
                    mcp_auth::mcp_check_oauth_support,
                    mcp_auth::mcp_get_oauth_client,
                    mcp_auth::mcp_set_oauth_client,
                ]
            }
        }))
        .build(tauri::generate_context!())
        .expect("error while running tauri application")
        .run(|_app, _event| {
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Opened { urls } = _event {
                utils::mcpb::queue_opened(
                    _app,
                    urls.into_iter().filter_map(|url| url.to_file_path().ok()),
                );
            }
        });
}
