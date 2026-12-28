//! The skill and the hook, without Claude Code's installer: a link `~/.claude/skills/pigeon`
//! to the plugin inside the app. Claude Code loads what lies there by itself, and an update of
//! the app brings the new skill along.
//!
//! Not `claude plugin install`: that writes the user's whole `settings.json` anew, in its own
//! order. This link, and the folder `skills` if there is none, is all Pigeon ever writes in `~/.claude`.
//!
//! **Only a link Pigeon made itself is ever changed or removed.** Which one that is stands in
//! a note in the app's own folder. Whatever else has that name stays, also a broken link.
use std::ffi::OsString;
use std::fs::{self, File, OpenOptions};
use std::io::{Error, ErrorKind, Result};
use std::os::unix::ffi::OsStrExt;
use std::os::unix::fs::{MetadataExt, symlink};
use std::path::PathBuf;
use std::time::UNIX_EPOCH;

use serde::Serialize;
use tauri::{AppHandle, Manager};

use crate::claude::{self, Installed};

/// The same as `SkillLink` in src/bridge.ts.
#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum SkillLink {
    /// This copy of the app was built without the plugin, or runs with a `PIGEON_HOME` only.
    Off,
    /// The app lies where it won't stay.
    Homeless,
    Missing,
    /// Pigeon's own link, but to another copy of the app, mostly where it was before.
    Moved,
    /// Something of that name is there, and Pigeon didn't make it.
    Other,
    Linked,
}

pub struct Places {
    /// In the app.
    plugin: PathBuf,
    /// Where Claude Code looks.
    link: PathBuf,
    /// The mark of the link that Pigeon made.
    note: PathBuf,
}

/// The folder of Claude Code. A test build has a `PIGEON_HOME`, and must never write into the
/// user's real folder by accident: it needs one that is given just as explicitly.
fn claude_folder(pigeon_home: Option<OsString>, given: Option<OsString>, home: Option<PathBuf>) -> Option<PathBuf> {
    match pigeon_home.filter(|folder| !folder.is_empty()) {
        Some(_) => given.map(PathBuf::from).filter(|folder| folder.is_absolute()),
        None => Some(home?.join(".claude")),
    }
}

impl Places {
    fn of(app: &AppHandle) -> Option<Places> {
        let pigeon_home = std::env::var_os("PIGEON_HOME").filter(|home| !home.is_empty());
        let claude = claude_folder(pigeon_home.clone(), std::env::var_os("PIGEON_CLAUDE_FOLDER"), claude::home())?;
        let folder = match pigeon_home {
            Some(home) => home.into(),
            None => app.path().app_data_dir().ok()?,
        };
        Some(Places {
            plugin: std::env::current_exe().ok()?.parent()?.parent()?.join("Resources/plugin"),
            link: claude.join("skills/pigeon"),
            note: folder.join("skill-link"),
        })
    }

    pub fn state(&self) -> SkillLink {
        let Ok(plugin) = self.plugin.join(".claude-plugin/plugin.json").canonicalize() else { return SkillLink::Off };
        if self.link.join(".claude-plugin/plugin.json").canonicalize().is_ok_and(|there| there == plugin) {
            SkillLink::Linked
        } else if claude::passing(&self.plugin) {
            SkillLink::Homeless
        } else if self.is_own() {
            SkillLink::Moved
        } else if self.link.symlink_metadata().is_err_and(|error| error.kind() == ErrorKind::NotFound) {
            SkillLink::Missing
        } else {
            SkillLink::Other
        }
    }

    /// What tells the link that is there now from any other, also from one to the same place:
    /// where it leads, its number on the disk, and when it was made.
    fn mark(&self) -> Result<Vec<u8>> {
        let target = fs::read_link(&self.link)?;
        let link = self.link.symlink_metadata()?;
        let made = link.created()?.duration_since(UNIX_EPOCH).map_err(Error::other)?.as_nanos();
        Ok([target.as_os_str().as_bytes(), format!("\0{}\0{made}\0", link.ino()).as_bytes()].concat())
    }

    fn is_own(&self) -> bool {
        self.mark().is_ok_and(|mark| fs::read(&self.note).is_ok_and(|note| note == mark))
    }

    /// One at a time, also between two copies of the app. It ends when the file is dropped.
    fn lock(&self) -> Result<File> {
        if let Some(folder) = self.note.parent() {
            fs::create_dir_all(folder)?;
        }
        let file = OpenOptions::new().write(true).create(true).truncate(false).open(self.note.with_extension("lock"))?;
        file.lock()?;
        Ok(file)
    }

    /// `~/.claude` or its skills folder can be a link to a disk that is away for a moment. Then
    /// "not found" doesn't mean that Pigeon's link is gone.
    fn reachable(&self) -> Result<()> {
        for folder in self.link.ancestors().skip(1).take(2) {
            match folder.symlink_metadata() {
                Err(error) if error.kind() == ErrorKind::NotFound => {}
                Ok(_) if folder.metadata().is_ok() => {}
                _ => return Err(Error::other(format!("{} can't be reached right now. Nothing was changed", folder.display()))),
            }
        }
        Ok(())
    }

    fn add(&self, installed: &Installed) -> Result<()> {
        match installed {
            // Claude Code would not load the link beside it, also if it is turned off.
            Installed::On => return Ok(()),
            Installed::TurnedOff => return Err(Error::other("The plugin pigeon is turned off in Claude Code. Turn it on there with /plugin")),
            Installed::No => {}
        }
        let _lock = self.lock()?;
        self.reachable()?;
        match self.state() {
            SkillLink::Linked => Ok(()),
            SkillLink::Off => Err(Error::new(ErrorKind::NotFound, "This copy of Pigeon doesn't have the skill in it")),
            SkillLink::Homeless => Err(Error::other("Move Pigeon into your Applications folder first")),
            SkillLink::Other => Err(Error::new(ErrorKind::AlreadyExists, format!("{} is already there. Pigeon leaves it alone", self.link.display()))),
            SkillLink::Missing => {
                if let Some(folder) = self.link.parent() {
                    fs::create_dir_all(folder)?;
                }
                self.make()
            }
            SkillLink::Moved => {
                self.take_away()?;
                self.make()
            }
        }
    }

    /// The link, then the note, because only a link that is there has a mark. If the app is
    /// killed right between the two, the link works but counts as the user's: rather that than
    /// a note that claims a link of theirs.
    fn make(&self) -> Result<()> {
        // Fails if something came there in between.
        symlink(&self.plugin, &self.link)?;
        let mark = self.mark()?;
        self.remember(&mark).inspect_err(|_| {
            if self.mark().is_ok_and(|now| now == mark) {
                let _ = fs::remove_file(&self.link);
            }
        })
    }

    /// In one step, so there is never half a note.
    fn remember(&self, mark: &[u8]) -> Result<()> {
        let new = self.note.with_extension("new");
        fs::write(&new, mark)?;
        fs::rename(&new, &self.note)
    }

    /// Only the link, never what it leads to.
    fn remove(&self) -> Result<()> {
        let _lock = self.lock()?;
        self.reachable()?;
        // Its note may stay: it fits no other link.
        if self.link.symlink_metadata().is_err_and(|error| error.kind() == ErrorKind::NotFound) {
            return Ok(());
        }
        self.take_away()?;
        fs::remove_file(&self.note)
    }

    fn take_away(&self) -> Result<()> {
        if !self.is_own() {
            return Err(Error::other(format!("Pigeon can't tell that it made {}, so it stays. If you don't need it, you can delete it yourself", self.link.display())));
        }
        // It can't take a folder: for that there is another call.
        fs::remove_file(&self.link)
    }
}

pub fn state(app: &AppHandle) -> SkillLink {
    Places::of(app).map_or(SkillLink::Off, |places| places.state())
}

fn places(app: &AppHandle) -> std::result::Result<Places, String> {
    Places::of(app).ok_or_else(|| "This copy of Pigeon runs with a PIGEON_HOME of its own, so it leaves the real ~/.claude alone. To try it, set PIGEON_CLAUDE_FOLDER to a full path too.".into())
}

/// Only when the user clicks.
#[tauri::command(async)]
pub fn link_skill(app: AppHandle) -> std::result::Result<(), String> {
    places(&app)?.add(&claude::installed()).map_err(|error| error.to_string())
}

/// Only when the user clicks.
#[tauri::command(async)]
pub fn unlink_skill(app: AppHandle) -> std::result::Result<(), String> {
    places(&app)?.remove().map_err(|error| error.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::Path;
    use std::os::unix::fs::PermissionsExt;

    struct Mac {
        root: PathBuf,
        places: Places,
        _folder: tempfile::TempDir,
    }

    fn app(root: &Path, name: &str) -> PathBuf {
        let plugin = root.join(name).join("Contents/Resources/plugin");
        fs::create_dir_all(plugin.join(".claude-plugin")).unwrap();
        fs::write(plugin.join(".claude-plugin/plugin.json"), name).unwrap();
        plugin
    }

    fn mac() -> Mac {
        let folder = tempfile::tempdir().unwrap();
        let root = folder.path().canonicalize().unwrap();
        fs::create_dir(root.join(".claude")).unwrap();
        fs::write(root.join(".claude/settings.json"), "{\n    \"model\":   \"opus\" }").unwrap();
        fs::write(root.join(".claude/CLAUDE.md"), "Mine.").unwrap();
        let places = Places { plugin: app(&root, "Pigeon.app"), link: root.join(".claude/skills/pigeon"), note: root.join("own/skill-link") };
        Mac { root, places, _folder: folder }
    }

    impl Mac {
        fn add(&self) -> Result<()> {
            self.places.add(&Installed::No)
        }

        fn moved_to(&mut self, name: &str) {
            fs::rename(self.root.join("Pigeon.app"), self.root.join(name)).unwrap();
            self.places.plugin = self.root.join(name).join("Contents/Resources/plugin");
        }

        /// Everything in ~/.claude: names, contents, and where links lead.
        fn claude(&self) -> Vec<(PathBuf, String)> {
            fn walk(folder: &Path, all: &mut Vec<(PathBuf, String)>) {
                for entry in fs::read_dir(folder).unwrap() {
                    let path = entry.unwrap().path();
                    let kind = path.symlink_metadata().unwrap();
                    let what = if kind.is_symlink() { format!("-> {}", fs::read_link(&path).unwrap().display()) } else if kind.is_dir() { "folder".into() } else { fs::read_to_string(&path).unwrap() };
                    if kind.is_dir() { walk(&path, all); }
                    all.push((path, what));
                }
            }
            let mut all = Vec::new();
            walk(&self.root.join(".claude"), &mut all);
            all.sort();
            all
        }
    }

    #[test]
    fn one_link_comes_and_goes_and_nothing_else_changes() {
        let mac = mac();
        fs::create_dir_all(mac.root.join(".claude/skills/mine")).unwrap();
        let before = mac.claude();
        assert_eq!(mac.places.state(), SkillLink::Missing);
        mac.add().unwrap();
        mac.add().unwrap();
        assert_eq!(mac.places.state(), SkillLink::Linked);
        assert_eq!(mac.claude().len(), before.len() + 1);
        mac.places.remove().unwrap();
        mac.places.remove().unwrap();
        assert_eq!(mac.claude(), before);
        assert!(mac.places.plugin.join(".claude-plugin/plugin.json").exists(), "what it led to stays");
        assert!(!mac.places.note.exists());
    }

    #[test]
    fn whatever_else_has_that_name_stays() {
        let make: [(&str, fn(&Mac)); 5] = [
            ("a folder", |mac| fs::create_dir(&mac.places.link).unwrap()),
            ("a file", |mac| fs::write(&mac.places.link, "mine").unwrap()),
            ("a link to something else", |mac| symlink(mac.root.join(".claude"), &mac.places.link).unwrap()),
            ("a broken link", |mac| symlink("/nowhere/pigeon", &mac.places.link).unwrap()),
            ("a broken link that looks like Pigeon's", |mac| symlink("/Applications/Old Pigeon.app/Contents/Resources/plugin", &mac.places.link).unwrap()),
        ];
        for (what, make) in make {
            let mac = mac();
            // Also when Pigeon had made one there before, and still has its note.
            mac.add().unwrap();
            fs::remove_file(&mac.places.link).unwrap();
            make(&mac);
            let before = mac.claude();
            assert_eq!(mac.places.state(), SkillLink::Other, "{what}");
            mac.add().unwrap_err();
            mac.places.remove().unwrap_err();
            assert_eq!(mac.claude(), before, "{what}");
        }
    }

    #[test]
    fn something_that_took_the_place_of_the_link_stays() {
        let mac = mac();
        mac.add().unwrap();
        fs::remove_file(&mac.places.link).unwrap();
        fs::create_dir(&mac.places.link).unwrap();
        fs::write(mac.places.link.join("SKILL.md"), "mine").unwrap();
        let before = mac.claude();
        mac.places.remove().unwrap_err();
        mac.add().unwrap_err();
        assert_eq!(mac.claude(), before);
    }

    #[test]
    fn a_link_the_user_made_works_but_is_not_ours_to_remove() {
        let mac = mac();
        fs::create_dir_all(mac.places.link.parent().unwrap()).unwrap();
        symlink(&mac.places.plugin, &mac.places.link).unwrap();
        assert_eq!(mac.places.state(), SkillLink::Linked);
        mac.add().unwrap();
        let why = mac.places.remove().unwrap_err().to_string();
        assert!(why.contains(mac.places.link.to_str().unwrap()) && why.contains("delete it yourself"), "{why}");
        assert_eq!(mac.places.state(), SkillLink::Linked);
    }

    #[test]
    fn after_the_app_was_moved_the_link_is_repaired_or_removed() {
        for repair in [true, false] {
            let mut mac = mac();
            mac.add().unwrap();
            mac.moved_to("Pigeon 2.app");
            assert_eq!(mac.places.state(), SkillLink::Moved);
            if repair {
                mac.add().unwrap();
                assert_eq!(mac.places.state(), SkillLink::Linked);
            }
            mac.places.remove().unwrap();
            assert_eq!(mac.places.state(), SkillLink::Missing);
        }
    }

    #[test]
    fn a_repair_that_was_interrupted_can_be_finished() {
        let mut mac = mac();
        mac.add().unwrap();
        mac.moved_to("Pigeon 2.app");
        mac.places.take_away().unwrap();
        assert_eq!(mac.places.state(), SkillLink::Missing);
        mac.add().unwrap();
        assert_eq!(mac.places.state(), SkillLink::Linked);
        mac.places.remove().unwrap();
    }

    #[test]
    fn a_link_that_cannot_be_noted_is_taken_back() {
        let mac = mac();
        fs::create_dir_all(mac.places.note.with_extension("new")).unwrap();
        mac.add().unwrap_err();
        assert_eq!(mac.places.state(), SkillLink::Missing);
    }

    #[test]
    fn a_test_build_never_gets_the_real_folder_by_accident() {
        let folder = |pigeon: Option<&str>, given: Option<&str>| claude_folder(pigeon.map(Into::into), given.map(Into::into), Some("/Users/me".into()));
        assert_eq!(folder(None, None), Some("/Users/me/.claude".into()));
        assert_eq!(folder(Some(""), None), Some("/Users/me/.claude".into()));
        assert_eq!(folder(None, Some("/try")), Some("/Users/me/.claude".into()), "only for a test build");
        for given in [None, Some(""), Some("try")] {
            assert_eq!(folder(Some("/try/pigeon"), given), None);
        }
        assert_eq!(folder(Some("/try/pigeon"), Some("/try/claude")), Some("/try/claude".into()));
    }

    #[test]
    fn an_update_at_the_same_place_needs_nothing() {
        let mac = mac();
        mac.add().unwrap();
        fs::remove_dir_all(mac.root.join("Pigeon.app")).unwrap();
        assert_eq!(mac.places.state(), SkillLink::Off, "the app is gone for a moment");
        app(&mac.root, "Pigeon.app");
        assert_eq!(mac.places.state(), SkillLink::Linked);
    }

    #[test]
    fn beside_the_plugin_from_claude_code_no_link_is_made() {
        let mac = mac();
        let before = mac.claude();
        mac.places.add(&Installed::On).unwrap();
        mac.places.add(&Installed::TurnedOff).unwrap_err();
        assert_eq!(mac.claude(), before);
    }

    #[test]
    fn a_folder_that_cannot_be_written_stays_as_it_is() {
        let mac = mac();
        let skills = mac.root.join(".claude/skills");
        fs::create_dir(&skills).unwrap();
        let may = |mode| fs::set_permissions(&skills, fs::Permissions::from_mode(mode)).unwrap();
        may(0o555);
        let before = mac.claude();
        mac.add().unwrap_err();
        assert_eq!(mac.claude(), before);
        may(0o755);
        mac.add().unwrap();
        may(0o555);
        mac.places.remove().unwrap_err();
        assert_eq!(mac.places.state(), SkillLink::Linked);
        may(0o755);
        // It is still known as Pigeon's own.
        mac.places.remove().unwrap();
    }

    #[test]
    fn a_skills_folder_that_is_a_link_or_a_file() {
        let linked = mac();
        fs::create_dir(linked.root.join("dotfiles")).unwrap();
        symlink(linked.root.join("dotfiles"), linked.root.join(".claude/skills")).unwrap();
        linked.add().unwrap();
        linked.places.remove().unwrap();
        assert!(linked.root.join(".claude/skills").is_symlink());

        let file = mac();
        fs::write(file.root.join(".claude/skills"), "mine").unwrap();
        file.add().unwrap_err();
        assert_eq!(fs::read_to_string(file.root.join(".claude/skills")).unwrap(), "mine");
    }

    #[test]
    fn no_link_without_a_note_or_to_a_place_that_goes_away() {
        let mut mac = mac();
        fs::write(mac.root.join("own"), "in the way").unwrap();
        mac.add().unwrap_err();
        assert_eq!(mac.places.state(), SkillLink::Missing);
        fs::remove_file(mac.root.join("own")).unwrap();

        mac.places.plugin = app(&mac.root, "AppTranslocation");
        assert_eq!(mac.places.state(), SkillLink::Homeless);
        mac.add().unwrap_err();
        assert!(mac.places.link.symlink_metadata().is_err());
    }

    /// Found by the independent check of 2026-12-28.
    #[test]
    fn a_link_the_user_makes_after_one_of_pigeons_is_theirs() {
        // Pigeon couldn't make one.
        let failed = mac();
        let skills = failed.root.join(".claude/skills");
        fs::create_dir(&skills).unwrap();
        fs::set_permissions(&skills, fs::Permissions::from_mode(0o555)).unwrap();
        failed.add().unwrap_err();
        fs::set_permissions(&skills, fs::Permissions::from_mode(0o755)).unwrap();
        // Or it was deleted by hand.
        let deleted = mac();
        deleted.add().unwrap();
        fs::remove_file(&deleted.places.link).unwrap();
        for mac in [failed, deleted] {
            symlink(&mac.places.plugin, &mac.places.link).unwrap();
            mac.places.remove().unwrap_err();
            assert!(mac.places.link.is_symlink());
        }
    }

    #[test]
    fn a_folder_that_is_away_for_a_moment_makes_nobody_forget_the_link() {
        for which in [".claude", ".claude/skills"] {
            let mac = mac();
            let disk = mac.root.join("disk");
            fs::create_dir(mac.root.join(".claude/skills")).unwrap();
            fs::rename(mac.root.join(which), &disk).unwrap();
            symlink(&disk, mac.root.join(which)).unwrap();
            mac.add().unwrap();
            fs::rename(&disk, mac.root.join("unplugged")).unwrap();
            mac.places.remove().unwrap_err();
            mac.add().unwrap_err();
            assert!(!disk.exists(), "nothing is made in its place");
            fs::rename(mac.root.join("unplugged"), &disk).unwrap();
            mac.places.remove().unwrap();
            assert_eq!(mac.places.state(), SkillLink::Missing);
        }
    }

    #[test]
    fn several_at_once_never_lose_track() {
        for (repair, removes) in [(false, false), (true, false), (false, true), (true, true)] {
            for _ in 0..50 {
                let mut mac = mac();
                if repair {
                    mac.add().unwrap();
                    mac.moved_to("Pigeon 2.app");
                }
                let gate = std::sync::Barrier::new(2);
                std::thread::scope(|threads| {
                    let one = threads.spawn(|| { gate.wait(); mac.add() });
                    let two = threads.spawn(|| { gate.wait(); if removes { mac.places.remove() } else { mac.add() } });
                    one.join().unwrap().unwrap();
                    two.join().unwrap().unwrap();
                });
                assert!(removes || mac.places.state() == SkillLink::Linked);
                mac.places.remove().unwrap();
                assert_eq!(mac.places.state(), SkillLink::Missing);
            }
        }
    }
}
