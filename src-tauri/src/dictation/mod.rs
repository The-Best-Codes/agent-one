pub mod live;
mod models;

use std::path::Path;

use tauri::webview::{PermissionKind, PermissionResponse};
use tauri::{Runtime, Webview};
use tinyasr::lid::{self, Mode};
use tinyasr::{Files, Models, SAMPLE_RATE, Word};

use models::{SPEECH_MODELS, SpeechModel};

const SAMPLES_PER_SECOND: usize = SAMPLE_RATE as usize;
const MIN_CONFIDENCE: f32 = 0.7;
const MAX_THREADS: usize = 4;

pub fn handle_permission_request<R: Runtime>(
    webview: Webview<R>,
    kind: PermissionKind,
) -> PermissionResponse {
    match kind {
        PermissionKind::Microphone if webview.label() == "main" => PermissionResponse::Allow,
        _ => PermissionResponse::Default,
    }
}

#[cfg(target_os = "linux")]
pub fn enable_microphone<R: Runtime>(app: &tauri::AppHandle<R>) {
    use tauri::Manager;
    use tauri_plugin_log::log;
    use webkit2gtk::{SettingsExt, WebViewExt};

    let Some(webview) = app.get_webview("main") else {
        return;
    };
    if let Err(error) = webview.with_webview(|platform| {
        if let Some(settings) = platform.inner().settings() {
            settings.set_enable_media_stream(true);
        }
    }) {
        log::error!("Failed to enable microphone access: {error}");
    }
}

fn thread_count() -> usize {
    std::thread::available_parallelism().map_or(1, |count| count.get().min(MAX_THREADS))
}

fn base_language(tag: &str) -> &str {
    tag.split(['-', '_']).next().unwrap_or(tag)
}

fn speech_model(language: &str) -> Option<&'static SpeechModel> {
    SPEECH_MODELS
        .iter()
        .find(|model| model.languages.contains(&language))
}

fn detect_language(
    voice_detector: &Path,
    language_detector: &Path,
    audio: &[f32],
    preferred: &[String],
) -> Result<Option<(String, &'static SpeechModel)>, String> {
    let read = |path: &Path| std::fs::read(path).map_err(|error| error.to_string());
    let mut detector = lid::Model::from_bytes(&read(language_detector)?)?;
    detector.set_vad(&read(voice_detector)?)?;
    detector.set_threads(thread_count());

    let speech = detector.speech(audio).unwrap_or_default();
    if speech.is_empty() {
        return Ok(None);
    }

    let best_supported = |probabilities: &[f32]| {
        detector
            .top(probabilities, probabilities.len())
            .into_iter()
            .find_map(|(language, probability)| {
                speech_model(language).map(|model| (language.to_string(), model, probability))
            })
    };
    let probabilities = detector.predict_parallel(&speech, Mode::Fast);
    let best = best_supported(&probabilities)
        .filter(|(_, _, probability)| *probability >= MIN_CONFIDENCE)
        .or_else(|| {
            let preferred: Vec<&str> = preferred.iter().map(|tag| base_language(tag)).collect();
            best_supported(&detector.restrict(&probabilities, &preferred))
        });
    Ok(best.map(|(language, model, _)| (language, model)))
}

fn language_variant<'a>(
    codes: &[&'a str],
    language: &str,
    preferred: &[String],
) -> Option<&'a str> {
    let matches = || {
        codes.iter().copied().filter(|code| {
            code.eq_ignore_ascii_case(language)
                || base_language(code).eq_ignore_ascii_case(language)
        })
    };
    let is_preferred = |code: &str| {
        code.split_once(['-', '_']).is_some_and(|(base, variant)| {
            preferred.iter().any(|tag| {
                base_language(tag).eq_ignore_ascii_case(base)
                    && tag
                        .split('-')
                        .skip(1)
                        .any(|part| part.eq_ignore_ascii_case(variant))
            })
        })
    };
    matches()
        .find(|code| is_preferred(code))
        .or_else(|| matches().next())
}

fn load_models(voice_detector: &Path, speech_model: &Path) -> Result<Models, String> {
    let read = |path: &Path| std::fs::read(path).map_err(|error| error.to_string());
    let mut models = Models::load(Files {
        asr: &read(speech_model)?,
        vad: &read(voice_detector)?,
    })?;
    models.set_threads(thread_count());
    Ok(models)
}

fn join_words(words: impl IntoIterator<Item = Word>) -> String {
    let mut text = String::new();
    for word in words {
        if !word.join && !text.is_empty() {
            text.push(' ');
        }
        text.push_str(&word.text);
    }
    text
}

fn parse_audio(request: &tauri::ipc::Request<'_>) -> Result<Vec<f32>, String> {
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else {
        return Err("The recording isn't valid.".into());
    };
    Ok(bytes
        .as_chunks()
        .0
        .iter()
        .map(|sample| f32::from_le_bytes(*sample))
        .collect())
}
