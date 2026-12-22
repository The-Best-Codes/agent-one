use std::fs::{self, File};
use std::io;
use std::path::{Component, Path, PathBuf};

use serde::Serialize;
use tauri::{AppHandle, Manager, Runtime};
use zip::ZipArchive;

use super::mcpb::{MAX_ENTRIES, MAX_UNPACKED_BYTES, extract, replace_dir, slug_from_name};

const MANIFEST_NAME: &str = "plugin.json";
const MISSING_MANIFEST: &str =
    "This isn't a plugin. Choose a folder or .zip file with a plugin.json file in it.";

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PreparedPlugin {
    id: String,
    dir: String,
    skipped: Vec<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InstalledPlugin {
    root: String,
    data: String,
}

struct PluginPaths {
    plugins: PathBuf,
    data: PathBuf,
    staging: PathBuf,
}

fn plugin_paths<R: Runtime>(app: &AppHandle<R>) -> Result<PluginPaths, String> {
    let base = app
        .path()
        .app_local_data_dir()
        .map_err(|error| error.to_string())?;
    Ok(PluginPaths {
        plugins: base.join("plugins"),
        data: base.join("plugin-data"),
        staging: base.join("plugin-staging"),
    })
}

fn plugin_slug(name: &str) -> Result<String, String> {
    if name.is_empty() {
        return Err("This plugin's plugin.json file is missing a name.".into());
    }
    Ok(slug_from_name(name))
}

fn staging_dir(paths: &PluginPaths, id: &str) -> Result<PathBuf, String> {
    let id = uuid::Uuid::parse_str(id).map_err(|error| error.to_string())?;
    Ok(paths.staging.join(id.to_string()))
}

fn to_text(path: &Path) -> Result<String, String> {
    path.to_str()
        .map(String::from)
        .ok_or_else(|| "The plugin folder path isn't valid.".to_string())
}

fn resolved_text(path: &Path) -> Result<String, String> {
    #[cfg(unix)]
    let path = &path.canonicalize().map_err(|error| error.to_string())?;
    to_text(path)
}

fn remove_dir(dir: &Path) -> Result<(), String> {
    match fs::remove_dir_all(dir) {
        Err(error) if error.kind() != io::ErrorKind::NotFound => Err(error.to_string()),
        _ => Ok(()),
    }
}

#[cfg(unix)]
fn create_link(target: &Path, link: &Path, _is_dir: bool) -> io::Result<()> {
    std::os::unix::fs::symlink(target, link)
}

#[cfg(windows)]
fn create_link(target: &Path, link: &Path, is_dir: bool) -> io::Result<()> {
    if is_dir {
        std::os::windows::fs::symlink_dir(target, link)
    } else {
        std::os::windows::fs::symlink_file(target, link)
    }
}

struct Copier {
    root: PathBuf,
    entries: usize,
    bytes: u64,
    skipped: Vec<String>,
}

impl Copier {
    fn copy_file(&mut self, source: &Path, dest: &Path, size: u64) -> Result<(), String> {
        self.bytes += size;
        if self.bytes > MAX_UNPACKED_BYTES {
            return Err("This plugin is too large.".into());
        }
        fs::copy(source, dest).map_err(|error| error.to_string())?;
        Ok(())
    }

    fn copy_link(&mut self, source: &Path, dest: &Path, relative: &Path) -> Result<bool, String> {
        let Ok(target) = source.canonicalize() else {
            return Ok(false);
        };
        let Ok(inside) = target.strip_prefix(&self.root) else {
            return Ok(false);
        };
        if inside
            .components()
            .next()
            .is_none_or(|part| part.as_os_str() == ".git")
        {
            return Ok(false);
        }
        let metadata = fs::metadata(&target).map_err(|error| error.to_string())?;
        let mut link = PathBuf::new();
        for _ in relative.components().skip(1) {
            link.push(Component::ParentDir);
        }
        link.push(inside);
        if create_link(&link, dest, metadata.is_dir()).is_ok() {
            return Ok(true);
        }
        if !metadata.is_file() {
            return Ok(false);
        }
        self.copy_file(&target, dest, metadata.len())?;
        Ok(true)
    }

    fn copy_dir(&mut self, source: &Path, dest: &Path, relative: &Path) -> Result<(), String> {
        fs::create_dir_all(dest).map_err(|error| error.to_string())?;
        for entry in fs::read_dir(source).map_err(|error| error.to_string())? {
            let entry = entry.map_err(|error| error.to_string())?;
            let name = entry.file_name();
            if relative.as_os_str().is_empty() && name == ".git" {
                continue;
            }
            self.entries += 1;
            if self.entries > MAX_ENTRIES {
                return Err("This plugin has too many files.".into());
            }
            let kind = entry.file_type().map_err(|error| error.to_string())?;
            let from = entry.path();
            let to = dest.join(&name);
            let path = relative.join(&name);
            if kind.is_dir() {
                self.copy_dir(&from, &to, &path)?;
            } else if kind.is_file() {
                let size = entry.metadata().map_err(|error| error.to_string())?.len();
                self.copy_file(&from, &to, size)?;
            } else if !kind.is_symlink() || !self.copy_link(&from, &to, &path)? {
                self.skipped.push(path.to_string_lossy().into_owned());
            }
        }
        Ok(())
    }
}

fn find_plugin_root(dir: &Path) -> Result<PathBuf, String> {
    if dir.join(MANIFEST_NAME).is_file() {
        return Ok(dir.to_path_buf());
    }
    let nested: Vec<PathBuf> = fs::read_dir(dir)
        .map_err(|error| error.to_string())?
        .filter_map(Result::ok)
        .map(|entry| entry.path())
        .filter(|path| path.join(MANIFEST_NAME).is_file())
        .collect();
    match nested.as_slice() {
        [root] => Ok(root.clone()),
        _ => Err(MISSING_MANIFEST.into()),
    }
}

fn stage(source: &Path, dest: &Path) -> Result<Vec<String>, String> {
    if source.is_dir() {
        if !source.join(MANIFEST_NAME).is_file() {
            return Err(MISSING_MANIFEST.into());
        }
        let root = source.canonicalize().map_err(|error| error.to_string())?;
        let mut copier = Copier {
            root: root.clone(),
            entries: 0,
            bytes: 0,
            skipped: Vec::new(),
        };
        copier.copy_dir(&root, dest, Path::new(""))?;
        return Ok(copier.skipped);
    }
    let file = File::open(source).map_err(|error| error.to_string())?;
    let mut archive =
        ZipArchive::new(file).map_err(|error| format!("This file isn't a valid .zip: {error}"))?;
    let unpacked = dest.with_extension("zip");
    let result = extract(&mut archive, &unpacked).and_then(|skipped| {
        let root = find_plugin_root(&unpacked)?;
        fs::rename(&root, dest).map_err(|error| error.to_string())?;
        Ok(skipped
            .iter()
            .filter_map(|path| {
                let path = unpacked.join(path);
                let path = path.strip_prefix(&root).ok()?;
                Some(path.to_string_lossy().into_owned())
            })
            .collect())
    });
    let _ = fs::remove_dir_all(&unpacked);
    result
}

fn prepare(paths: &PluginPaths, source: &Path) -> Result<PreparedPlugin, String> {
    remove_dir(&paths.staging)?;
    fs::create_dir_all(&paths.staging).map_err(|error| error.to_string())?;
    let id = uuid::Uuid::new_v4().to_string();
    let dir = paths.staging.join(&id);
    match stage(source, &dir) {
        Ok(skipped) => Ok(PreparedPlugin {
            id,
            dir: to_text(&dir)?,
            skipped,
        }),
        Err(error) => {
            let _ = fs::remove_dir_all(&dir);
            Err(error)
        }
    }
}

fn commit(paths: &PluginPaths, id: &str) -> Result<InstalledPlugin, String> {
    let staging = staging_dir(paths, id)?;
    let manifest = fs::read(staging.join(MANIFEST_NAME)).map_err(|error| error.to_string())?;
    let manifest = manifest.strip_prefix(b"\xef\xbb\xbf").unwrap_or(&manifest);
    let manifest: serde_json::Value =
        serde_json::from_slice(manifest).map_err(|error| error.to_string())?;
    let name = manifest
        .get("name")
        .and_then(|name| name.as_str())
        .unwrap_or_default();
    let slug = plugin_slug(name)?;
    let root = paths.plugins.join(&slug);
    let data = paths.data.join(&slug);
    fs::create_dir_all(&paths.plugins).map_err(|error| error.to_string())?;
    fs::create_dir_all(&data).map_err(|error| error.to_string())?;
    replace_dir(&staging, &root)?;
    Ok(InstalledPlugin {
        root: resolved_text(&root)?,
        data: resolved_text(&data)?,
    })
}

async fn run<R, T, F>(app: AppHandle<R>, task: F) -> Result<T, String>
where
    R: Runtime,
    T: Send + 'static,
    F: FnOnce(PluginPaths) -> Result<T, String> + Send + 'static,
{
    let paths = plugin_paths(&app)?;
    tauri::async_runtime::spawn_blocking(move || task(paths))
        .await
        .map_err(|error| error.to_string())?
}

#[tauri::command]
pub async fn plugin_prepare<R: Runtime>(
    app: AppHandle<R>,
    path: String,
) -> Result<PreparedPlugin, String> {
    run(app, move |paths| prepare(&paths, Path::new(&path))).await
}

#[tauri::command]
pub async fn plugin_commit<R: Runtime>(
    app: AppHandle<R>,
    id: String,
) -> Result<InstalledPlugin, String> {
    run(app, move |paths| commit(&paths, &id)).await
}

#[tauri::command]
pub async fn plugin_discard<R: Runtime>(app: AppHandle<R>, id: String) -> Result<(), String> {
    run(app, move |paths| remove_dir(&staging_dir(&paths, &id)?)).await
}

#[tauri::command]
pub async fn plugin_remove<R: Runtime>(app: AppHandle<R>, name: String) -> Result<(), String> {
    run(app, move |paths| {
        let slug = plugin_slug(&name)?;
        remove_dir(&paths.plugins.join(&slug))?;
        remove_dir(&paths.data.join(&slug))
    })
    .await
}
