use std::sync::Mutex;

static CLIPBOARD: Mutex<Option<arboard::Clipboard>> = Mutex::new(None);

#[tauri::command]
pub fn copy_file_to_clipboard(path: String) -> Result<(), String> {
    let mut guard = CLIPBOARD.lock().map_err(|error| error.to_string())?;
    let mut clipboard = match guard.take() {
        Some(clipboard) => clipboard,
        None => arboard::Clipboard::new().map_err(|error| error.to_string())?,
    };
    let result = clipboard.set().file_list(&[path]);
    *guard = Some(clipboard);
    result.map_err(|error| error.to_string())
}
