//! Which questions the user has looked at, for the dot in the list and the number on the Dock icon. It is nobody's business but
//! theirs: it isn't in the store, so no session and no `pigeon` command comes across it.
use std::collections::BTreeMap;
use std::io::ErrorKind;
use std::path::PathBuf;
use std::sync::Mutex;

use tauri::{App, AppHandle, Manager, State};

use crate::watch;

/// Per question the revision that was looked at. The rules are in `src/looked.ts`.
pub type Looked = BTreeMap<u32, u32>;

/// The file, one write at a time.
pub struct LookedAt(Mutex<PathBuf>);

/// In the app's own folder. With `PIGEON_HOME` the numbers are other ones, then it lies there.
pub fn open(app: &App) -> tauri::Result<LookedAt> {
    let folder = match std::env::var_os("PIGEON_HOME").filter(|home| !home.is_empty()) {
        Some(home) => home.into(),
        None => app.path().app_data_dir()?,
    };
    Ok(LookedAt(Mutex::new(folder.join("looked-at.json"))))
}

impl LookedAt {
    pub fn read(&self) -> Result<Looked, String> {
        let file = self.0.lock().unwrap_or_else(|broken| broken.into_inner());
        match std::fs::read(&*file) {
            Ok(json) => serde_json::from_slice(&json).map_err(|e| e.to_string()),
            Err(error) if error.kind() == ErrorKind::NotFound => Ok(Looked::new()),
            Err(error) => Err(error.to_string()),
        }
    }

    fn write(&self, looked: &Looked) -> Result<(), String> {
        let file = self.0.lock().unwrap_or_else(|broken| broken.into_inner());
        let json = serde_json::to_vec(looked).map_err(|e| e.to_string())?;
        let next = file.with_extension("json.new");
        if let Some(folder) = file.parent() {
            std::fs::create_dir_all(folder).map_err(|e| e.to_string())?;
        }
        // In one step, so there is never half a file.
        std::fs::write(&next, json)
            .and_then(|()| std::fs::rename(&next, &*file))
            .map_err(|e| e.to_string())
    }
}

#[tauri::command(async)]
pub fn looked(file: State<LookedAt>) -> Result<Looked, String> {
    file.read()
}

#[tauri::command(async)]
pub fn save_looked(app: AppHandle, file: State<LookedAt>, looked: Looked) -> Result<(), String> {
    file.write(&looked)?;
    watch::count_again(&app);
    Ok(())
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
        let there = std::fs::read_dir(path.parent().unwrap()).unwrap().count();
        assert_eq!(there, 1, "nothing is left behind");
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
}
