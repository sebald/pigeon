//! Looks for a new version at the start and once a day and loads it quietly. It is
//! only put in place when the user says so.
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Mutex, MutexGuard, OnceLock};
use std::thread::Thread;
use std::time::{Duration, SystemTime};

use pigeon_store::Store;
use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_updater::{Error, Update, UpdaterExt};

const EVERY: Duration = Duration::from_secs(24 * 60 * 60);
/// What didn't work, usually without internet, is tried again after this.
const AGAIN: Duration = Duration::from_secs(60 * 60);

/// Stands in tauri.conf.json until there is a key. Without one nothing could be checked.
const NO_KEY: &str = "PLACEHOLDER";

/// What the page shows, exported to `src/app-types.gen.ts` via `ts-rs`.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "camelCase", tag = "state")]
pub enum Progress {
    /// This copy can't update itself.
    Off,
    #[default]
    Quiet,
    Looking,
    Latest,
    Ready {
        next: String,
    },
    Failed {
        problem: String,
    },
}

#[derive(Serialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[cfg_attr(test, ts(rename = "Update"))]
pub struct Shown {
    version: String,
    #[serde(flatten)]
    progress: Progress,
}

#[derive(Default)]
pub struct Updates {
    progress: Mutex<Progress>,
    ready: Mutex<Option<(Update, Vec<u8>)>>,
    /// One look at a time.
    busy: tauri::async_runtime::Mutex<()>,
    /// What looks once a day. It sleeps most of the time.
    daily: OnceLock<Thread>,
    /// The new version is in place and Pigeon is about to close for it.
    installed: AtomicBool,
}

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(|broken| broken.into_inner())
}

pub fn start(app: AppHandle) {
    if tauri::is_dev() || !has_key(&app) {
        return show(&app, Progress::Off);
    }
    let handle = app.clone();
    let daily = std::thread::spawn(move || {
        let app = handle;
        let mut looked: Option<SystemTime> = None;
        loop {
            // If the settings can't be read, it stays as quiet as the user may have wanted.
            let wanted = app.state::<Store>().settings().is_ok_and(|now| now.automatic_updates);
            if wanted && is_due(looked, SystemTime::now()) && tauri::async_runtime::block_on(look(&app)).is_ok() {
                looked = Some(SystemTime::now());
            }
            std::thread::park_timeout(AGAIN);
        }
    });
    let _ = app.state::<Updates>().daily.set(daily.thread().clone());
}

/// The settings changed: maybe it should look now.
pub fn wake(app: &AppHandle) {
    if let Some(daily) = app.state::<Updates>().daily.get() {
        daily.unpark();
    }
}

/// By the clock on the wall: the other one stands still while the Mac sleeps.
fn is_due(looked: Option<SystemTime>, now: SystemTime) -> bool {
    // An error: the clock was set back since then.
    looked.is_none_or(|at| now.duration_since(at).map_or(true, |time| time >= EVERY))
}

fn has_key(app: &AppHandle) -> bool {
    let updater = app.config().plugins.0.get("updater");
    let key = updater.and_then(|updater| updater["pubkey"].as_str());
    key.is_some_and(|key| !key.starts_with(NO_KEY))
}

fn show(app: &AppHandle, progress: Progress) {
    *lock(&app.state::<Updates>().progress) = progress;
    let _ = app.emit("update", ());
}

/// Says something only if there is an update. Loading it already checks its signature.
async fn look(app: &AppHandle) -> Result<bool, Error> {
    let updates = app.state::<Updates>();
    let _one = updates.busy.lock().await;
    let updater = app
        .updater_builder()
        .configure_client(|client| {
            client
                .connect_timeout(Duration::from_secs(20))
                .read_timeout(Duration::from_secs(30))
        })
        .build()?;
    let Some(update) = updater.check().await? else {
        return Ok(false);
    };
    let next = update.version.clone();
    let have = lock(&updates.ready).as_ref().map(|(update, _)| update.version.clone());
    if have.as_ref() != Some(&next) {
        let bytes = update.download(|_, _| {}, || {}).await?;
        *lock(&updates.ready) = Some((update, bytes));
    }
    show(app, Progress::Ready { next });
    Ok(true)
}

#[tauri::command]
pub fn update(app: AppHandle) -> Shown {
    Shown {
        version: app.package_info().version.to_string(),
        progress: lock(&app.state::<Updates>().progress).clone(),
    }
}

/// Asked for by the user, or because the settings opened, so it always says how it went.
#[tauri::command]
pub async fn look_for_update(app: AppHandle) {
    let now = lock(&app.state::<Updates>().progress).clone();
    if matches!(now, Progress::Off | Progress::Looking | Progress::Ready { .. }) {
        return;
    }
    show(&app, Progress::Looking);
    match look(&app).await {
        Ok(true) => {}
        Ok(false) => show(&app, Progress::Latest),
        Err(error) => show(&app, Progress::Failed { problem: words(&error) }),
    }
}

/// Comes back only if it didn't work. Then the installed app is still the old one.
#[tauri::command(async)]
pub fn restart_to_update(app: AppHandle) -> Result<(), String> {
    let updates = app.state::<Updates>();
    let ready = lock(&updates.ready);
    let (update, bytes) = ready.as_ref().ok_or("There is no update to install.")?;
    update.install(bytes).map_err(|error| words(&error))?;
    updates.installed.store(true, Ordering::Relaxed);
    app.restart()
}

/// Called when Pigeon closes. Tauri's restart opens the new version behind all other windows,
/// so this one goes first. If it doesn't work, it returns and Tauri's still follows.
pub fn reopen_in_front(app: &AppHandle) {
    if !app.state::<Updates>().installed.load(Ordering::Relaxed) {
        return;
    }
    let Some(bundle) = tauri::process::current_binary(&app.env()).ok().and_then(|at| bundle(&at)) else {
        return;
    };
    if open(&bundle).status().is_ok_and(|status| status.success()) {
        app.cleanup_before_exit();
        std::process::exit(0);
    }
}

/// Pigeon.app, from Pigeon.app/Contents/MacOS/pigeon-app.
fn bundle(binary: &Path) -> Option<PathBuf> {
    let bundle = binary.ancestors().nth(3)?;
    bundle.extension().is_some_and(|kind| kind == "app").then(|| bundle.into())
}

/// `-n`: this one still runs. Never with `-g`, that means in the background.
fn open(bundle: &Path) -> Command {
    let mut open = Command::new("/usr/bin/open");
    open.arg("-n").arg(bundle);
    open
}

fn words(error: &Error) -> String {
    match error {
        Error::Reqwest(_) | Error::Network(_) | Error::ReleaseNotFound => {
            "Can't reach the updates on GitHub right now.".into()
        }
        Error::Minisign(_)
        | Error::Base64(_)
        | Error::SignatureUtf8(_)
        | Error::SignedVersionMismatch { .. }
        | Error::MissingSignedVersion => {
            "The new version isn't signed the way it should be, so it was not installed.".into()
        }
        // From the disk image, or where macOS put it because it was never moved.
        Error::Io(error) if error.kind() == std::io::ErrorKind::ReadOnlyFilesystem => {
            "Move Pigeon to your Applications folder first.".into()
        }
        other => format!("That didn't work: {other}"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_page_gets_the_version_and_how_far_it_is() {
        let shown = |progress| {
            serde_json::to_string(&Shown { version: "0.1.0".into(), progress }).unwrap()
        };
        assert_eq!(shown(Progress::Quiet), r#"{"version":"0.1.0","state":"quiet"}"#);
        assert_eq!(
            shown(Progress::Ready { next: "0.2.0".into() }),
            r#"{"version":"0.1.0","state":"ready","next":"0.2.0"}"#
        );
    }

    #[test]
    fn looks_at_the_start_and_once_a_day() {
        let start = SystemTime::now();
        assert!(is_due(None, start));
        assert!(!is_due(Some(start), start + EVERY - Duration::from_secs(1)));
        assert!(is_due(Some(start), start + EVERY));
        assert!(is_due(Some(start), start - Duration::from_secs(60)), "the clock was set back");
    }

    #[test]
    fn comes_back_in_front_after_an_update() {
        let app = bundle(Path::new("/Applications/Pigeon.app/Contents/MacOS/pigeon-app")).unwrap();
        assert_eq!(app, Path::new("/Applications/Pigeon.app"));
        assert!(open(&app).get_args().eq(["-n", "/Applications/Pigeon.app"]));
        assert_eq!(bundle(Path::new("/code/pigeon/target/debug/pigeon-app")), None);
    }

    #[test]
    fn says_in_plain_words_what_went_wrong() {
        let wrong_key = Error::SignedVersionMismatch { signed: "1".into(), announced: "2".into() };
        assert!(words(&wrong_key).contains("isn't signed"));
        assert!(words(&Error::ReleaseNotFound).contains("GitHub"));
        let read_only = std::io::Error::from(std::io::ErrorKind::ReadOnlyFilesystem);
        assert!(words(&Error::Io(read_only)).contains("Applications"));
    }
}
