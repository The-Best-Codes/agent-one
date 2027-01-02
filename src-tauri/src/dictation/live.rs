use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::sync::mpsc::{Receiver, Sender, channel};

use serde::Serialize;
use tauri::ipc::Channel;
use tauri::{AppHandle, Runtime, State};
use tinyasr::{Event, Options, Session};

use super::models::{LANGUAGE_DETECTOR, SpeechModel, VOICE_DETECTOR, ensure_model};
use super::{
    SAMPLES_PER_SECOND, detect_language, join_words, language_variant, load_models, parse_audio,
};

const FIRST_DETECTION_SAMPLES: usize = SAMPLES_PER_SECOND * 3 / 2;
const LAST_DETECTION_SAMPLES: usize = 12 * SAMPLES_PER_SECOND;
const DONE_TALKING_SAMPLES: usize = 2 * SAMPLES_PER_SECOND;

#[derive(Serialize)]
#[serde(tag = "type", content = "text", rename_all = "camelCase")]
pub enum LiveEvent {
    Text(String),
    DoneTalking,
}

#[derive(Serialize)]
pub struct Dictation {
    text: String,
    language: String,
}

#[derive(Default)]
pub struct LiveDictation(Mutex<Option<Sender<Vec<f32>>>>);

impl LiveDictation {
    fn replace(&self, sender: Option<Sender<Vec<f32>>>) {
        *self.0.lock().unwrap_or_else(|error| error.into_inner()) = sender;
    }
}

fn receive(receiver: &Receiver<Vec<f32>>) -> Option<Vec<f32>> {
    let mut audio = receiver.recv().ok()?;
    audio.extend(receiver.try_iter().flatten());
    Some(audio)
}

fn transcribe_live(
    voice_detector: &Path,
    language_detector: &Path,
    preferred: &[String],
    receiver: &Receiver<Vec<f32>>,
    speech_model_path: impl Fn(&'static SpeechModel) -> Result<PathBuf, String>,
    on_event: impl Fn(LiveEvent),
) -> Result<Option<Dictation>, String> {
    let detect =
        |audio: &[f32]| detect_language(voice_detector, language_detector, audio, preferred);
    let mut audio = Vec::new();
    let mut detected = loop {
        let samples = receive(receiver);
        let is_last = samples.is_none();
        audio.extend(samples.unwrap_or_default());
        if !is_last && audio.len() < FIRST_DETECTION_SAMPLES {
            continue;
        }
        if let Some(detected) = detect(&audio)? {
            break detected;
        }
        if is_last {
            return Ok(None);
        }
        audio.drain(..audio.len() - FIRST_DETECTION_SAMPLES / 2);
    };

    'language: loop {
        let (language, speech_model) = detected;
        let models = load_models(voice_detector, &speech_model_path(speech_model)?)?;
        let code = language_variant(&models.langs(), &language, preferred)
            .ok_or("The speech model doesn't support this language.")?
            .to_string();
        let mut session = Session::new(&models, &[&code], Options::default());
        let mut committed = Vec::new();
        let mut next_detection = audio.len() * 2;
        let mut samples = audio.clone();
        let mut quiet_samples = None;
        let mut is_last = false;
        loop {
            let mut text = None;
            quiet_samples = quiet_samples.map(|count| count + samples.len());
            let events = if is_last {
                session.finish()
            } else {
                session.push(&samples)
            };
            for event in events {
                match event {
                    Event::Commit(words) => committed.extend(words),
                    Event::Replace(words) => committed = words,
                    Event::Partial { open, tail } => {
                        let is_sentence_over =
                            open.is_empty() && tail.is_empty() && !committed.is_empty();
                        quiet_samples = is_sentence_over.then_some(0);
                        text = Some(join_words(
                            committed.iter().cloned().chain(open).chain(tail),
                        ));
                    }
                    _ => {}
                }
            }
            if is_last {
                let text = join_words(committed);
                return Ok((!text.is_empty()).then_some(Dictation { text, language }));
            }
            if let Some(text) = text {
                on_event(LiveEvent::Text(text));
            }
            if quiet_samples.is_some_and(|count| count >= DONE_TALKING_SAMPLES) {
                quiet_samples = None;
                on_event(LiveEvent::DoneTalking);
            }

            let next = receive(receiver);
            is_last = next.is_none();
            samples = next.unwrap_or_default();
            if next_detection > LAST_DETECTION_SAMPLES {
                continue;
            }
            audio.extend_from_slice(&samples);
            if is_last || audio.len() >= next_detection {
                next_detection = audio.len() * 2;
                if let Some(next) = detect(&audio)?
                    && next.0 != language
                {
                    detected = next;
                    continue 'language;
                }
            }
        }
    }
}

#[tauri::command]
pub async fn dictation_live<R: Runtime>(
    app: AppHandle<R>,
    live: State<'_, LiveDictation>,
    languages: Vec<String>,
    on_event: Channel<LiveEvent>,
) -> Result<Option<Dictation>, String> {
    let (sender, receiver) = channel();
    live.replace(Some(sender));

    let voice_detector = ensure_model(&app, &VOICE_DETECTOR).await?;
    let language_detector = ensure_model(&app, &LANGUAGE_DETECTOR).await?;
    tauri::async_runtime::spawn_blocking(move || {
        transcribe_live(
            &voice_detector,
            &language_detector,
            &languages,
            &receiver,
            |model| tauri::async_runtime::block_on(ensure_model(&app, &model.file)),
            |event| {
                let _ = on_event.send(event);
            },
        )
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
pub fn dictation_live_push(
    live: State<'_, LiveDictation>,
    request: tauri::ipc::Request<'_>,
) -> Result<(), String> {
    let audio = parse_audio(&request)?;
    let sender = live.0.lock().unwrap_or_else(|error| error.into_inner());
    if let Some(sender) = sender.as_ref() {
        let _ = sender.send(audio);
    }
    Ok(())
}

#[tauri::command]
pub fn dictation_live_stop(live: State<'_, LiveDictation>) {
    live.replace(None);
}
