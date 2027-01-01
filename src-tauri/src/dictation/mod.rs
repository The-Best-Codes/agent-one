pub mod live;
mod models;

use std::path::Path;

use serde::Serialize;
use tauri::webview::{PermissionKind, PermissionResponse};
use tauri::{AppHandle, Runtime, Webview};
use tinyasr::lid::{self, Mode};
use tinyasr::{DEFAULT_BEAM, Files, Models, SAMPLE_RATE, Transcription, Word};

use models::{LANGUAGE_DETECTOR, SPEECH_MODELS, SpeechModel, VOICE_DETECTOR, ensure_model};

const LANGUAGES_HEADER: &str = "dictation-languages";
const SAMPLES_PER_SECOND: usize = SAMPLE_RATE as usize;
const MIN_CONFIDENCE: f32 = 0.4;
const SHORT_SPEECH_MIN_CONFIDENCE: f32 = 0.85;
const SHORT_SPEECH_SAMPLES: usize = 2 * SAMPLES_PER_SECOND;
const DETECTION_SAMPLES: usize = 60 * SAMPLES_PER_SECOND;
const MIN_SEGMENT_SAMPLES: usize = 8 * SAMPLES_PER_SECOND;
const MAX_SEGMENT_SAMPLES: usize = 15 * SAMPLES_PER_SECOND;
const PAUSE_SAMPLES: usize = SAMPLES_PER_SECOND / 5;
const MAX_THREADS: usize = 4;

#[derive(Serialize)]
pub struct Dictation {
    text: String,
    language: String,
}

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
pub fn enable_microphone<R: Runtime>(app: &AppHandle<R>) {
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
    let min_confidence = if speech.len() < SHORT_SPEECH_SAMPLES {
        SHORT_SPEECH_MIN_CONFIDENCE
    } else {
        MIN_CONFIDENCE
    };
    let probabilities = detector.predict_parallel(&speech, Mode::Fast);
    let best = best_supported(&probabilities)
        .filter(|(_, _, probability)| *probability >= min_confidence)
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

fn split_at_pauses(mut audio: &[f32]) -> Vec<&[f32]> {
    let mut segments = Vec::new();
    while audio.len() > MAX_SEGMENT_SAMPLES {
        let energy = |start: &usize| -> f32 {
            audio[*start..*start + PAUSE_SAMPLES]
                .iter()
                .map(|sample| sample * sample)
                .sum()
        };
        let pause = (MIN_SEGMENT_SAMPLES..MAX_SEGMENT_SAMPLES - PAUSE_SAMPLES)
            .step_by(PAUSE_SAMPLES / 4)
            .min_by(|a, b| energy(a).total_cmp(&energy(b)))
            .unwrap_or(MIN_SEGMENT_SAMPLES);
        let (segment, rest) = audio.split_at(pause + PAUSE_SAMPLES / 2);
        segments.push(segment);
        audio = rest;
    }
    segments.push(audio);
    segments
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

fn transcribe(
    voice_detector: &Path,
    speech_model: &Path,
    audio: &[f32],
    language: &str,
    preferred: &[String],
) -> Result<String, String> {
    let models = load_models(voice_detector, speech_model)?;
    let code = language_variant(&models.langs(), language, preferred)
        .ok_or("The speech model doesn't support this language.")?;
    Ok(join_words(split_at_pauses(audio).into_iter().flat_map(
        |segment| Transcription::new(&models, segment, &[code], DEFAULT_BEAM).flatten(),
    )))
}

#[tauri::command]
pub async fn dictation_transcribe<R: Runtime>(
    app: AppHandle<R>,
    request: tauri::ipc::Request<'_>,
) -> Result<Option<Dictation>, String> {
    let audio = parse_audio(&request)?;
    let preferred: Vec<String> = request
        .headers()
        .get(LANGUAGES_HEADER)
        .and_then(|value| value.to_str().ok())
        .unwrap_or_default()
        .split(',')
        .map(String::from)
        .collect();

    let voice_detector = ensure_model(&app, &VOICE_DETECTOR).await?;
    let language_detector = ensure_model(&app, &LANGUAGE_DETECTOR).await?;
    let detected = {
        let voice_detector = voice_detector.clone();
        let audio = audio[..audio.len().min(DETECTION_SAMPLES)].to_vec();
        let preferred = preferred.clone();
        tauri::async_runtime::spawn_blocking(move || {
            detect_language(&voice_detector, &language_detector, &audio, &preferred)
        })
        .await
        .map_err(|error| error.to_string())??
    };
    let Some((language, model)) = detected else {
        return Ok(None);
    };

    let speech_model = ensure_model(&app, &model.file).await?;
    tauri::async_runtime::spawn_blocking(move || {
        let text = transcribe(
            &voice_detector,
            &speech_model,
            &audio,
            &language,
            &preferred,
        )?;
        Ok((!text.is_empty()).then_some(Dictation { text, language }))
    })
    .await
    .map_err(|error| error.to_string())?
}
