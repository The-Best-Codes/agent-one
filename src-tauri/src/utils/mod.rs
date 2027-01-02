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

pub use device::*;
pub use notification_settings::*;
pub use project_files::*;
pub use update_management::*;
