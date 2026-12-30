//! Which questions the user has looked at, for the dot in the list. It is nobody's business but theirs: it isn't in the store, so no session and no `pigeon` command comes across it.
use std::collections::BTreeMap;
use std::fs::{File, OpenOptions};
use std::io::{ErrorKind, Write};
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use tauri::{App, Manager, State};
use tempfile::NamedTempFile;

/// Per question the revision that was looked at. The rules are in `src/looked.ts`.
pub type Looked = BTreeMap<u32, u32>;

/// The file, serialized across threads (`Mutex`) and across app instances (`looked-at.lock`).
pub struct LookedAt(Mutex<PathBuf>);

/// In the app's own folder. With `PIGEON_HOME` the numbers are other ones, then it lies there.
pub fn open(app: &App) -> tauri::Result<LookedAt> {
    let folder = match std::env::var_os("PIGEON_HOME").filter(|home| !home.is_empty()) {
        Some(home) => home.into(),
        None => app.path().app_data_dir()?,
    };
    Ok(LookedAt(Mutex::new(folder.join("looked-at.json"))))
}

fn lock_file(file: &Path, exclusive: bool) -> Result<Option<File>, String> {
    let Some(folder) = file.parent() else {
        return Ok(None);
    };
    if exclusive {
        std::fs::create_dir_all(folder).map_err(|e| e.to_string())?;
    } else if !folder.exists() {
        return Ok(None);
    }
    let lock_path = folder.join("looked-at.lock");
    let lock = OpenOptions::new()
        .write(true)
        .create(true)
        .truncate(false)
        .open(&lock_path)
        .map_err(|e| e.to_string())?;
    if exclusive {
        lock.lock().map_err(|e| e.to_string())?;
    } else {
        lock.lock_shared().map_err(|e| e.to_string())?;
    }
    Ok(Some(lock))
}

impl LookedAt {
    pub fn read(&self) -> Result<Looked, String> {
        let file = self.0.lock().unwrap_or_else(|broken| broken.into_inner());
        let _lock = lock_file(&file, false)?;
        match std::fs::read(&*file) {
            Ok(json) => serde_json::from_slice(&json).map_err(|e| e.to_string()),
            Err(error) if error.kind() == ErrorKind::NotFound => Ok(Looked::new()),
            Err(error) => Err(error.to_string()),
        }
    }

    fn write(&self, looked: &Looked) -> Result<(), String> {
        let file = self.0.lock().unwrap_or_else(|broken| broken.into_inner());
        let _lock = lock_file(&file, true)?;
        let json = serde_json::to_vec(looked).map_err(|e| e.to_string())?;
        let folder = file.parent().ok_or("Missing parent folder for looked-at.json")?;
        std::fs::create_dir_all(folder).map_err(|e| e.to_string())?;
        // Unique temp file beside destination + sync + atomic persist prevents cross-process temp races.
        let mut temp = NamedTempFile::new_in(folder).map_err(|e| e.to_string())?;
        temp.write_all(&json).map_err(|e| e.to_string())?;
        temp.as_file().sync_data().map_err(|e| e.to_string())?;
        temp.persist(&*file).map_err(|e| e.error.to_string())?;
        Ok(())
    }
}

#[tauri::command(async)]
pub fn looked(file: State<LookedAt>) -> Result<Looked, String> {
    file.read()
}

#[tauri::command(async)]
pub fn save_looked(file: State<LookedAt>, looked: Looked) -> Result<(), String> {
    file.write(&looked)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn is_still_known_after_a_restart() {
        let home = tempfile::tempdir().unwrap();
        // The folder isn't there before the first time.
        let path = home.path().join("new").join("looked-at.json");
        let file = LookedAt(Mutex::new(path.clone()));
        assert_eq!(file.read().unwrap(), Looked::new());
        file.write(&Looked::from([(42, 1)])).unwrap();
        file.write(&Looked::from([(7, 1), (42, 2)])).unwrap();

        let restarted = LookedAt(Mutex::new(path.clone()));
        assert_eq!(restarted.read().unwrap(), Looked::from([(7, 1), (42, 2)]));
        let names: Vec<_> = std::fs::read_dir(path.parent().unwrap())
            .unwrap()
            .map(|e| e.unwrap().file_name().to_string_lossy().into_owned())
            .collect();
        assert!(names.contains(&"looked-at.json".to_string()));
        assert!(names.iter().all(|name| name == "looked-at.json" || name == "looked-at.lock"), "{names:?}");
    }

    #[test]
    fn says_so_if_the_file_is_damaged_and_can_write_it_again() {
        let home = tempfile::tempdir().unwrap();
        let path = home.path().join("looked-at.json");
        std::fs::write(&path, "{\"42\":").unwrap();
        let file = LookedAt(Mutex::new(path));
        assert!(file.read().is_err());
        file.write(&Looked::from([(42, 1)])).unwrap();
        assert_eq!(file.read().unwrap(), Looked::from([(42, 1)]));
    }

    #[test]
    fn concurrent_writers_never_leave_corrupt_json_or_temp_files() {
        let home = tempfile::tempdir().unwrap();
        let path = home.path().join("looked-at.json");
        std::thread::scope(|scope| {
            for worker in 0..4u32 {
                let path = path.clone();
                scope.spawn(move || {
                    let instance = LookedAt(Mutex::new(path));
                    for round in 0..25u32 {
                        instance.write(&Looked::from([(worker, round)])).unwrap();
                        let _ = instance.read().unwrap();
                    }
                });
            }
        });
        let final_read = LookedAt(Mutex::new(path.clone())).read().unwrap();
        assert_eq!(final_read.len(), 1);
        let leftovers: Vec<_> = std::fs::read_dir(home.path())
            .unwrap()
            .map(|e| e.unwrap().file_name().to_string_lossy().into_owned())
            .filter(|name| name != "looked-at.json" && name != "looked-at.lock")
            .collect();
        assert!(leftovers.is_empty(), "leftover temp files: {leftovers:?}");
    }
}
