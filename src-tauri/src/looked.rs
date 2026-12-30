//! Which questions the user has looked at, for the dot in the list. It is nobody's business but theirs: it isn't in the store, so no session and no `pigeon` command comes across it.
use std::collections::BTreeMap;
use std::io::{ErrorKind, Write};
use std::path::PathBuf;
use std::sync::Mutex;

use tauri::{App, Manager, State};
use tempfile::NamedTempFile;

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
        let folder = file.parent().ok_or("looked-at.json has no folder")?;
        std::fs::create_dir_all(folder).map_err(|e| e.to_string())?;
        // In one step, so there is never half a file. Under a name of its own, because a second copy of the app may write too.
        let mut next = NamedTempFile::new_in(folder).map_err(|e| e.to_string())?;
        next.write_all(&json).map_err(|e| e.to_string())?;
        next.persist(&*file).map_err(|e| e.to_string())?;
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

    #[test]
    fn two_copies_of_the_app_can_write_at_once() {
        let home = tempfile::tempdir().unwrap();
        std::thread::scope(|scope| {
            for copy in 0..4 {
                let file = LookedAt(Mutex::new(home.path().join("looked-at.json")));
                scope.spawn(move || {
                    for revision in 0..50 {
                        file.write(&Looked::from([(copy, revision)])).unwrap();
                        file.read().unwrap();
                    }
                });
            }
        });
        assert_eq!(std::fs::read_dir(home.path()).unwrap().count(), 1, "nothing is left behind");
    }
}
