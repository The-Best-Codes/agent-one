use std::{
    collections::HashMap,
    io::{Read, Write},
    sync::{
        LazyLock, Mutex,
        mpsc::{Sender, channel, sync_channel},
    },
    thread,
};

use portable_pty::{ChildKiller, CommandBuilder, MasterPty, PtySize, native_pty_system};
use tauri::ipc::{Channel, InvokeResponseBody};

const MAX_PENDING_CHUNKS: usize = 2;
const MAX_CHUNK_BYTES: usize = 256 * 1024;
const MAX_QUEUED_READS: usize = 256;

struct Session {
    input: Sender<Vec<u8>>,
    acks: Sender<()>,
    killer: Box<dyn ChildKiller + Send + Sync>,
    master: Box<dyn MasterPty + Send>,
}

impl Drop for Session {
    fn drop(&mut self) {
        let _ = self.killer.kill();
    }
}

static SESSIONS: LazyLock<Mutex<HashMap<String, Session>>> = LazyLock::new(Default::default);

fn pty_size(cols: u16, rows: u16) -> PtySize {
    PtySize {
        cols,
        rows,
        ..Default::default()
    }
}

fn shell_command(cwd: Option<String>) -> CommandBuilder {
    let mut command = if cfg!(windows) {
        CommandBuilder::new("powershell.exe")
    } else {
        CommandBuilder::new_default_prog()
    };
    command.env("TERM", "xterm-256color");
    command.env("COLORTERM", "truecolor");
    if cfg!(target_os = "macos") && command.get_env("LANG").is_none() {
        command.env("LANG", "en_US.UTF-8");
    }
    if let Some(cwd) = cwd {
        command.cwd(cwd);
    }
    command
}

#[tauri::command(async)]
pub fn terminal_open(
    id: String,
    cwd: Option<String>,
    cols: u16,
    rows: u16,
    on_event: Channel<InvokeResponseBody>,
) -> Result<(), String> {
    let pair = native_pty_system()
        .openpty(pty_size(cols, rows))
        .map_err(|error| error.to_string())?;
    let mut reader = pair
        .master
        .try_clone_reader()
        .map_err(|error| error.to_string())?;
    let mut writer = pair
        .master
        .take_writer()
        .map_err(|error| error.to_string())?;
    let mut child = pair
        .slave
        .spawn_command(shell_command(cwd))
        .map_err(|error| error.to_string())?;
    let killer = child.clone_killer();
    let (input, pending_input) = channel::<Vec<u8>>();
    let (acks, pending_acks) = channel::<()>();

    thread::spawn(move || {
        for data in pending_input {
            if writer.write_all(&data).is_err() {
                break;
            }
        }
    });

    let (output, pending_output) = sync_channel::<Vec<u8>>(MAX_QUEUED_READS);
    thread::spawn(move || {
        let mut buffer = [0; 16 * 1024];
        while let Ok(length @ 1..) = reader.read(&mut buffer) {
            if output.send(buffer[..length].to_vec()).is_err() {
                break;
            }
        }
    });

    let on_output = on_event.clone();
    thread::spawn(move || {
        let mut pending_chunks = 0;
        while let Ok(mut chunk) = pending_output.recv() {
            while chunk.len() < MAX_CHUNK_BYTES
                && let Ok(data) = pending_output.try_recv()
            {
                chunk.extend_from_slice(&data);
            }
            if on_output.send(InvokeResponseBody::Raw(chunk)).is_err() {
                break;
            }
            pending_chunks += 1;
            pending_chunks -= pending_acks.try_iter().count();
            if pending_chunks >= MAX_PENDING_CHUNKS {
                if pending_acks.recv().is_err() {
                    break;
                }
                pending_chunks -= 1;
            }
        }
    });

    thread::spawn(move || {
        let _ = child.wait();
        let _ = on_event.send(InvokeResponseBody::Json("null".into()));
    });

    let previous = SESSIONS.lock().unwrap().insert(
        id,
        Session {
            input,
            acks,
            killer,
            master: pair.master,
        },
    );
    drop(previous);
    Ok(())
}

#[tauri::command]
pub fn terminal_write(id: String, data: String) {
    if let Some(session) = SESSIONS.lock().unwrap().get(&id) {
        let _ = session.input.send(data.into_bytes());
    }
}

#[tauri::command]
pub fn terminal_ack(id: String) {
    if let Some(session) = SESSIONS.lock().unwrap().get(&id) {
        let _ = session.acks.send(());
    }
}

#[tauri::command]
pub fn terminal_resize(id: String, cols: u16, rows: u16) -> Result<(), String> {
    match SESSIONS.lock().unwrap().get(&id) {
        Some(session) => session
            .master
            .resize(pty_size(cols, rows))
            .map_err(|error| error.to_string()),
        None => Ok(()),
    }
}

#[tauri::command(async)]
pub fn terminal_close(id: String) {
    let session = SESSIONS.lock().unwrap().remove(&id);
    drop(session);
}
