#[cfg(not(any(target_os = "android", target_os = "ios")))]
pub mod headless_webview;

#[cfg(not(any(target_os = "android", target_os = "ios")))]
pub mod clipboard;

#[cfg(not(any(target_os = "android", target_os = "ios")))]
pub mod cron;

#[cfg(not(any(target_os = "android", target_os = "ios")))]
pub mod mcpb;

#[cfg(not(any(target_os = "android", target_os = "ios")))]
pub mod plugins;

pub mod device;
pub mod notification_settings;
pub mod project_files;
pub mod update_management;

#[cfg(not(any(target_os = "android", target_os = "ios")))]
pub use clipboard::*;

#[cfg(not(any(target_os = "android", target_os = "ios")))]
pub use cron::*;

#[cfg(not(any(target_os = "android", target_os = "ios")))]
pub use headless_webview::*;

pub use device::*;
pub use notification_settings::*;
pub use project_files::*;
pub use update_management::*;
