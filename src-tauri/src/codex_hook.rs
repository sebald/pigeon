//! User-level Codex SessionStart. Trust is managed exclusively by Codex.
//! The note in Pigeon's store gates the CLI and records which containers we created.
use std::fs;
use std::io::{Error, ErrorKind, Result, Write};
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use tauri::AppHandle;
use tempfile::NamedTempFile;

use crate::{claude, command_link, skill_link};

struct Hook {
    file: PathBuf,
    note: PathBuf,
    entry: Value,
}

#[derive(Serialize, Deserialize)]
struct Note {
    file: PathBuf,
    created_file: bool,
    created_hooks: bool,
    created_event: bool,
}

impl Hook {
    fn places() -> Result<Self> {
        let home = claude::home().ok_or_else(|| Error::other(claude::NO_HOME))?;
        let store = pigeon_store::default_home().ok_or_else(|| Error::other(claude::NO_HOME))?;
        // Never follow a real CODEX_HOME out of an isolated preview.
        let config = match std::env::var_os("CODEX_HOME").filter(|p| !p.is_empty()) {
            Some(folder) if std::env::var_os("PIGEON_HOME").is_none_or(|p| p.is_empty()) => PathBuf::from(folder),
            _ => home.join(".codex"),
        };
        Self::new(&home, &store, &config)
    }

    fn new(home: &Path, store: &Path, config: &Path) -> Result<Self> {
        if !config.is_absolute() {
            return Err(Error::other("CODEX_HOME must be an absolute path"));
        }
        let bin = home.join(".local/bin/pigeon");
        let bin = bin.to_str().ok_or_else(|| Error::other("The command path is not UTF-8"))?;
        let command = format!("'{}' codex-start", bin.replace('\'', "'\\''"));
        Ok(Self {
            file: config.join("hooks.json"),
            note: store.join("codex-hook.json"),
            entry: json!({"hooks": [{"type":"command", "command": command, "timeout": 5, "statusMessage":"Loading Pigeon"}]}),
        })
    }

    fn enabled(&self) -> bool {
        self.note.is_file() && read(&self.file).ok().flatten().and_then(|bytes| serde_json::from_slice::<Value>(&bytes).ok())
            .is_some_and(|doc| doc["hooks"]["SessionStart"].as_array().is_some_and(|items| items.contains(&self.entry)))
    }

    fn change(&self, on: bool) -> Result<()> {
        let _lock = claude::lock(&self.note)?;
        let saved = read(&self.note)?;
        if !on && saved.is_none() {
            return Ok(());
        }
        let owned = saved.as_deref().map(serde_json::from_slice::<Note>).transpose()?;
        if owned.as_ref().is_some_and(|note| note.file != self.file) {
            return Err(Error::other("The Codex folder changed. Switch back to the original folder before changing this hook"));
        }
        claude::reachable(&self.file)?;
        let before = read(&self.file)?;
        let mut doc: Value = match &before {
            Some(bytes) => serde_json::from_slice(bytes).map_err(|e| Error::other(format!("Can't read Codex hooks.json: {e}")))?,
            None => json!({}),
        };
        let invalid = || Error::other("Unexpected format in Codex hooks.json. Pigeon left it alone");
        let root = doc.as_object_mut().ok_or_else(invalid)?;
        let created_hooks = !root.contains_key("hooks");
        let hooks = root.entry("hooks").or_insert_with(|| json!({})).as_object_mut().ok_or_else(invalid)?;
        let created_event = !hooks.contains_key("SessionStart");
        let entries = hooks.entry("SessionStart").or_insert_with(|| json!([])).as_array_mut().ok_or_else(invalid)?;
        let index = entries.iter().position(|entry| entry == &self.entry);
        if on {
            if index.is_some() && owned.is_some() {
                return Ok(());
            }
            if entries.iter().any(|entry| entry["hooks"].as_array().is_some_and(|commands| {
                commands.iter().any(|cmd| cmd["command"] == self.entry["hooks"][0]["command"])
            })) {
                return Err(Error::other("A Pigeon startup hook is already configured in Codex. Review it with /hooks"));
            }
            let note = Note { file: self.file.clone(), created_file: before.is_none(), created_hooks, created_event };
            entries.push(self.entry.clone());
            // Until the note exists, a newly installed hook is inert.
            let written = serde_json::to_vec_pretty(&doc)?;
            replace(&self.file, before.as_deref(), Some(&written))?;
            if let Err(error) = replace(&self.note, saved.as_deref(), Some(&serde_json::to_vec(&note)?)) {
                replace(&self.file, Some(&written), before.as_deref())?;
                return Err(error);
            }
        } else if let Some(note) = owned {
            if let Some(index) = index {
                entries.remove(index);
                if note.created_event && entries.is_empty() { hooks.remove("SessionStart"); }
                if note.created_hooks && hooks.is_empty() { root.remove("hooks"); }
                let remove = note.created_file && root.is_empty();
                let after = serde_json::to_vec_pretty(&doc)?;
                replace(&self.file, before.as_deref(), (!remove).then_some(after.as_slice()))?;
            }
            replace(&self.note, saved.as_deref(), None)?;
        }
        Ok(())
    }
}

fn read(file: &Path) -> Result<Option<Vec<u8>>> {
    match file.symlink_metadata() {
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e),
        Ok(meta) if !meta.is_file() => Err(Error::other(format!("{} is not a regular file. Pigeon left it alone", file.display()))),
        Ok(_) => fs::read(file).map(Some),
    }
}

/// Check for intervening edits and write beside the destination so replacement is atomic.
fn replace(file: &Path, before: Option<&[u8]>, after: Option<&[u8]>) -> Result<()> {
    let dir = file.parent().ok_or_else(|| Error::other("Missing parent folder"))?;
    fs::create_dir_all(dir)?;
    let mut temp = NamedTempFile::new_in(dir)?;
    if let Some(content) = after {
        temp.write_all(content)?;
        if before.is_some() { temp.as_file().set_permissions(file.metadata()?.permissions())?; }
    }
    if read(file)?.as_deref() != before {
        return Err(Error::other(format!("{} changed. Try again", file.display())));
    }
    if after.is_none() {
        fs::remove_file(file)?;
    } else if before.is_none() {
        temp.persist_noclobber(file).map_err(|e| e.error)?;
    } else {
        temp.persist(file).map_err(|e| e.error)?;
    }
    Ok(())
}

pub fn enabled() -> bool {
    Hook::places().is_ok_and(|hook| hook.enabled())
}

#[tauri::command(async)]
pub fn set_codex_ask(app: AppHandle, on: bool) -> std::result::Result<(), String> {
    if on && (command_link::state(&app).0 != command_link::Command::Linked || skill_link::codex_state(&app).0 != skill_link::SkillLink::Linked) {
        return Err("Connect Codex first".into());
    }
    Hook::places().and_then(|hook| hook.change(on)).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::os::unix::fs::symlink;

    fn fixture() -> (tempfile::TempDir, Hook) {
        let temp = tempfile::tempdir().unwrap();
        let home = temp.path().join("Pip's Mac");
        let hook = Hook::new(&home, &temp.path().join("store"), temp.path()).unwrap();
        (temp, hook)
    }

    #[test]
    fn new_file_round_trip_and_shell_quoting() {
        let (_temp, hook) = fixture();
        hook.change(true).unwrap();
        hook.change(true).unwrap();
        assert!(hook.enabled());
        assert!(hook.entry["hooks"][0]["command"].as_str().unwrap().contains("Pip'\\''s Mac"));
        hook.change(false).unwrap();
        assert!(!hook.enabled() && !hook.file.exists() && !hook.note.exists());
    }

    #[test]
    fn keeps_other_hooks_and_later_edits() {
        let (_temp, hook) = fixture();
        let mut doc = json!({"description":"Mine","hooks":{"SessionStart":[{"hooks":[{"type":"command","command":"echo mine"}]}]}});
        fs::write(&hook.file, doc.to_string()).unwrap();
        hook.change(true).unwrap();
        let mut changed: Value = serde_json::from_slice(&fs::read(&hook.file).unwrap()).unwrap();
        assert_eq!(changed["hooks"]["SessionStart"].as_array().unwrap().len(), 2);
        changed["hooks"]["Stop"] = json!([]);
        fs::write(&hook.file, changed.to_string()).unwrap();
        hook.change(false).unwrap();
        doc["hooks"]["Stop"] = json!([]);
        assert_eq!(serde_json::from_slice::<Value>(&fs::read(&hook.file).unwrap()).unwrap(), doc);
    }

    #[test]
    fn leaves_malformed_files_unowned_hooks_and_symlinks_alone() {
        let (temp, hook) = fixture();
        for bytes in ["{".to_string(), r#"{"hooks":{"SessionStart":true}}"#.to_string(), json!({"hooks":{"SessionStart":[hook.entry]}}).to_string()] {
            fs::write(&hook.file, &bytes).unwrap();
            assert!(hook.change(true).is_err());
            hook.change(false).unwrap();
            assert_eq!(fs::read_to_string(&hook.file).unwrap(), bytes);
        }
        fs::remove_file(&hook.file).unwrap();
        symlink(temp.path().join("elsewhere"), &hook.file).unwrap();
        assert!(hook.change(true).is_err());
        assert!(hook.file.is_symlink());
    }
}
