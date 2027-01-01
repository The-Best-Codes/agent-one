use std::path::{Path, PathBuf};
use std::time::Duration;

use flate2::read::GzDecoder;
use sha2::{Digest, Sha256};
use tauri::{AppHandle, Emitter, Manager, Runtime, async_runtime::Mutex};
use tauri_plugin_http::reqwest;
use tauri_plugin_log::log;

const MODELS_URL: &str = "https://huggingface.co/TelegramMessenger/TinyASR/resolve/a0af25f631486ab93cc7dcc692123e968d31830d/models";

static DOWNLOAD_LOCK: Mutex<()> = Mutex::const_new(());

pub struct ModelFile {
    name: &'static str,
    sha256: &'static str,
}

pub struct SpeechModel {
    pub file: ModelFile,
    pub languages: &'static [&'static str],
}

const fn speech(
    name: &'static str,
    sha256: &'static str,
    languages: &'static [&'static str],
) -> SpeechModel {
    SpeechModel {
        file: ModelFile { name, sha256 },
        languages,
    }
}

pub const VOICE_DETECTOR: ModelFile = ModelFile {
    name: "silero_vad.onnx",
    sha256: "4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13",
};

pub const LANGUAGE_DETECTOR: ModelFile = ModelFile {
    name: "tinylid.bin",
    sha256: "40237963d6012b31ac8a62a3efe887f0a1a1a07ed6dd99bf0b3e48b739029876",
};

pub const SPEECH_MODELS: &[SpeechModel] = &[
    speech(
        "en-ru-uk.tzf",
        "5215d4e6c90b9c119f1267862d83833ba5b6ea9c28c5df4ebefe4265e26f2f53",
        &["en", "ru", "uk"],
    ),
    speech(
        "en-es-it-pt.tzf",
        "7f2dcfcf16abd076769291aff538afa48ae08697c1ec69b90c7b9896f28b2e20",
        &["es", "it", "pt"],
    ),
    speech(
        "fr-de.tzf",
        "bad824503ae2250abab9004e36e863746e540209e01200a2294314e185a6b226",
        &["fr", "de"],
    ),
    speech(
        "pl-cs-sk.tzf",
        "66ecf9a7b787e9dc77e8b1eb56357e38f309101ea8c531825b34961f8da891fd",
        &["pl", "cs", "sk"],
    ),
    speech(
        "nl-sv-no-da-is-af.tzf",
        "f3953e13b986071c11fc333ae6d9ca973fc0a67e9364fb5203e4ac7082e8d234",
        &["nl", "sv", "no", "da", "is", "af"],
    ),
    speech(
        "ro-sq.tzf",
        "3ded1e7a2330cf38ebabbf1521d90f91ab6f3c32fbf01be009910fc190546d91",
        &["ro", "sq"],
    ),
    speech(
        "hu-fi-et.tzf",
        "1a9748a89206e1dd0d34111d36e9c26e6ce81118da9258287601adcaaebca353",
        &["hu", "fi", "et"],
    ),
    speech(
        "el.tzf",
        "d3f8672c1908d2bcc34c92ee33b32ea89deea0c0e94559b923d5b4a7f3cc2361",
        &["el"],
    ),
    speech(
        "bg-sr-hr-bs-sl-mk.tzf",
        "5a0818f88129b4ca15a6e5684901329a056661d9b8b8025d69ac8bb242d9d189",
        &["bg", "sr", "hr", "bs", "sl", "mk"],
    ),
    speech(
        "be.tzf",
        "550c75a2e67f7d9a8f9a294a30d174ea3d4e6823035ce7905581f034c406f744",
        &["be"],
    ),
    speech(
        "lt-lv.tzf",
        "908d833e27a77289c20ff114b9567e45836d33eb7b79af037df649906b7d6991",
        &["lt", "lv"],
    ),
    speech(
        "hi-mr-ur.tzf",
        "e3e961db0dfb0fc7508b70015280a1e7aae97d5a458840ca08b7d475e59a94ed",
        &["hi", "mr", "ur"],
    ),
    speech(
        "bn.tzf",
        "acf676cdf33b97072f83224a5af7af105f1a4d86d7e448b6a4afc5d387cba791",
        &["bn"],
    ),
    speech(
        "gu-bn-pa-si-or-as.tzf",
        "5199fb8981ed019731d7baa1b078043607814b9c10ee76f0ef741a4583d9c83d",
        &["gu", "pa", "si", "or", "as"],
    ),
    speech(
        "ta-te-kn-ml.tzf",
        "650a602c38c3472f0edc7aed79419fa059dc1b8887dc2e49e2333503add04853",
        &["ta", "te", "kn", "ml"],
    ),
    speech(
        "zh.tzf",
        "533cd1ccf30fc6f4e0308dfa81f80f0323bacc51a927c1850a24e7a8e176bb59",
        &["zh"],
    ),
    speech(
        "ja.tzf",
        "a45ae9ceefd835f445129186d305162ee40a2c7603b2c8bd762e4a51cbb303d7",
        &["ja"],
    ),
    speech(
        "yue.tzf",
        "8e7cce5aed5c546930259bb7f0eb5073b72194c2a403775b5b30e00c32fec29e",
        &["yue"],
    ),
    speech(
        "ko.tzf",
        "90628502ceb88b0d06f7d47a0d01f2a2c5be7ff5df940050c8a58837396a24f0",
        &["ko"],
    ),
    speech(
        "ar.tzf",
        "ab77dcb6a17fd2b4b0d0ecf1534f6b1147ab28dbabcd6e5a4c4340bdd5eeb4e3",
        &["ar"],
    ),
    speech(
        "fa.tzf",
        "88dce8f9af55e337f325834222808017fe5764a35e5a8ac52375b4779808e71f",
        &["fa"],
    ),
    speech(
        "am.tzf",
        "51a75b6df8bdc1b1d220015c5a9849499dfe63b8e1c59b7e9d4fa5777f6bb827",
        &["am"],
    ),
    speech(
        "ku.tzf",
        "142e1985f19571e75761fecd7d40d27d67f6c21090e4245cdebbb28205b08ae8",
        &["ku-Kurmanji", "ku-Sorani"],
    ),
    speech(
        "he.tzf",
        "dcda824d137c690816796803af6dfccaab82beb3a1d9387e446803b12aa2d365",
        &["he"],
    ),
    speech(
        "id-ms.tzf",
        "5f4dc3a9a59b4ffbac3dfcef3cbd487c1859cb3967f38c1400e7a85230ae7eac",
        &["id", "ms"],
    ),
    speech(
        "vi.tzf",
        "57435cb0ccc03aabd571b15fe550dcb5474f7abc75d4e7f541aaa7d5cf6d25fe",
        &["vi"],
    ),
    speech(
        "th-lo.tzf",
        "0293cfe94a3a344c308365e348570427d6436f7bcc737da961d69eedc4c2b7d8",
        &["th", "lo"],
    ),
    speech(
        "my.tzf",
        "d0deec7b8c745e5f66424c3b98e745d300b0c5f881372a040216dfcbdffda7ce",
        &["my"],
    ),
    speech(
        "en-km.tzf",
        "3c967ecf85208ef859f8610084df306b844f01a82f072aeda1413f960774d590",
        &["km"],
    ),
    speech(
        "tr-az.tzf",
        "8c24de3262e4615cb0734a32be7ebf9e48eaddf60d9a9bfd4f95d16bb0691a78",
        &["tr", "az"],
    ),
    speech(
        "uz.tzf",
        "28593eb4d94907077162a508c3953913e25ee1ae7e1c49888812e86e4a955546",
        &["uz"],
    ),
    speech(
        "kk-ky.tzf",
        "9af0bc3bb49824d7c5e02a9f81118b19d5d8984af75479a8ab18e8e0ccc7bd12",
        &["kk", "ky"],
    ),
    speech(
        "tg.tzf",
        "362f72d70df36b7c7dfeb78b440165d2c3035468dcb39eed0997aa371ebe2f69",
        &["tg"],
    ),
    speech(
        "tk.tzf",
        "17c8a03f92f6a80f3d20536fea81b685b8fe801f7b2226c767cf0f27fb27c967",
        &["tk"],
    ),
    speech(
        "mn.tzf",
        "4ad0c074a4996f2e7de27a96504b5967fb53dc218b1c701c7c7b34d87f50f295",
        &["mn"],
    ),
    speech(
        "tt-ba.tzf",
        "3417ec872ce7cd9fff0935534a01d788d05b66d5c3e1b6c84f2b46d020442052",
        &["tt", "ba"],
    ),
    speech(
        "ka-hy.tzf",
        "28977ea8f4dae34968e1bc8f717dc8c34773fdbad97e5991c4fa369e22e5d73b",
        &["ka", "hy"],
    ),
];

async fn download(
    file: &ModelFile,
    mut on_progress: impl FnMut(u64, u64),
) -> Result<Vec<u8>, reqwest::Error> {
    let mut response = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::limited(5))
        .connect_timeout(Duration::from_secs(10))
        .read_timeout(Duration::from_secs(30))
        .build()?
        .get(format!("{MODELS_URL}/{}.gz", file.name))
        .send()
        .await?
        .error_for_status()?;
    let total = response.content_length().unwrap_or(0);
    let mut data = Vec::with_capacity(total as usize);
    while let Some(chunk) = response.chunk().await? {
        data.extend_from_slice(&chunk);
        on_progress(data.len() as u64, total);
    }
    Ok(data)
}

fn install(archive: &[u8], sha256: &str, path: &Path) -> Result<(), String> {
    let hash: String = Sha256::digest(archive)
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect();
    if hash != sha256 {
        return Err("The speech model download was damaged.".into());
    }
    let dir = path.parent().ok_or("The speech model path isn't valid.")?;
    std::fs::create_dir_all(dir).map_err(|error| error.to_string())?;
    let mut file = tempfile::NamedTempFile::new_in(dir).map_err(|error| error.to_string())?;
    std::io::copy(&mut GzDecoder::new(archive), &mut file).map_err(|error| error.to_string())?;
    file.persist(path).map_err(|error| error.to_string())?;
    Ok(())
}

pub async fn ensure_model<R: Runtime>(
    app: &AppHandle<R>,
    file: &'static ModelFile,
) -> Result<PathBuf, String> {
    let path = app
        .path()
        .app_local_data_dir()
        .map_err(|error| error.to_string())?
        .join("speech-models")
        .join(file.name);
    let _lock = DOWNLOAD_LOCK.lock().await;
    if path.exists() {
        return Ok(path);
    }

    let mut last_percent = None;
    let archive = download(file, |received, total| {
        let percent = (received * 100).checked_div(total);
        if percent != last_percent {
            last_percent = percent;
            let _ = app.emit_to("main", "dictation-download", percent);
        }
    })
    .await
    .map_err(|error| {
        log::error!("Couldn't download speech model {}: {error}", file.name);
        let _ = app.emit_to("main", "dictation-download", None::<u64>);
        "Couldn't download the speech model. Check your internet connection.".to_string()
    })?;

    let target = path.clone();
    tauri::async_runtime::spawn_blocking(move || install(&archive, file.sha256, &target))
        .await
        .map_err(|error| error.to_string())??;
    Ok(path)
}
