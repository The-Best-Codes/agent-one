use std::process::Command;

#[cfg(target_os = "linux")]
const LINUX_SETTINGS_COMMANDS: &[(&[&str], &str, &[&str])] = &[
    (
        &["gnome", "unity", "ubuntu"],
        "gnome-control-center",
        &["notifications"],
    ),
    (&["kde"], "systemsettings", &["kcm_notifications"]),
    (&["kde"], "kcmshell6", &["kcm_notifications"]),
    (&["kde"], "kcmshell5", &["kcm_notifications"]),
    (&["budgie"], "budgie-control-center", &["notifications"]),
    (
        &["cinnamon", "x-cinnamon"],
        "cinnamon-settings",
        &["notifications"],
    ),
    (&["xfce"], "xfce4-notifyd-config", &[]),
    (&["mate"], "mate-notification-properties", &[]),
    (&["lxqt"], "lxqt-config-notificationd", &[]),
];

fn spawn(program: &str, args: &[&str]) -> bool {
    match Command::new(program).args(args).spawn() {
        Ok(mut child) => {
            std::thread::spawn(move || {
                let _ = child.wait();
            });
            true
        }
        Err(_) => false,
    }
}

#[cfg(target_os = "macos")]
fn open() -> bool {
    spawn(
        "open",
        &["x-apple.systempreferences:com.apple.preference.notifications"],
    )
}

#[cfg(target_os = "windows")]
fn open() -> bool {
    spawn("explorer.exe", &["ms-settings:notifications"])
}

#[cfg(target_os = "linux")]
fn open() -> bool {
    let desktops = std::env::var("XDG_CURRENT_DESKTOP")
        .unwrap_or_default()
        .to_lowercase();
    let desktops: Vec<&str> = desktops.split(':').collect();
    let (matching, others): (Vec<_>, Vec<_>) = LINUX_SETTINGS_COMMANDS
        .iter()
        .partition(|(names, _, _)| names.iter().any(|name| desktops.contains(name)));
    matching
        .into_iter()
        .chain(others)
        .any(|(_, program, args)| spawn(program, args))
}

#[cfg(not(any(target_os = "macos", target_os = "windows", target_os = "linux")))]
fn open() -> bool {
    false
}

#[tauri::command]
pub fn open_notification_settings() -> bool {
    open()
}
