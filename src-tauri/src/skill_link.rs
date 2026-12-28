//! The skill and the hook, without Claude Code's installer: a link `~/.claude/skills/pigeon`
//! to the plugin inside the app. Claude Code loads what lies there by itself, and an update of
//! the app brings the new skill along.
//!
//! Not `claude plugin install`: that writes the user's whole `settings.json` anew, in its own
//! order. This link is the only thing Pigeon ever writes in `~/.claude`.
//!
//! **Only a link Pigeon made itself is ever changed or removed.** Which one that is stands in
//! a note in the app's own folder. Whatever else has that name stays, also a broken link.
use std::fs;
use std::io::{Error, ErrorKind, Result};
use std::os::unix::ffi::OsStrExt;
use std::os::unix::fs::symlink;
use std::path::{Path, PathBuf};

use serde::Serialize;
use tauri::{AppHandle, Manager};

use crate::claude::{self, Installed};

/// The same as `SkillLink` in src/bridge.ts.
#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum SkillLink {
    /// This copy of the app was built without the plugin.
    Off,
    /// The app lies where it won't stay.
    Homeless,
    Missing,
    /// Pigeon's own link, but to where the app was before.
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
    /// Where the links Pigeon made lead to, each ended by a zero byte, which no path contains.
    note: PathBuf,
}

impl Places {
    fn of(app: &AppHandle) -> Option<Places> {
        let folder = match std::env::var_os("PIGEON_HOME").filter(|home| !home.is_empty()) {
            Some(home) => home.into(),
            None => app.path().app_data_dir().ok()?,
        };
        Some(Places {
            plugin: std::env::current_exe().ok()?.parent()?.parent()?.join("Resources/plugin"),
            link: claude::home()?.join(".claude/skills/pigeon"),
            note: folder.join("skill-link"),
        })
    }

    pub fn state(&self) -> SkillLink {
        let Ok(plugin) = self.plugin.join(".claude-plugin/plugin.json").canonicalize() else { return SkillLink::Off };
        if self.link.join(".claude-plugin/plugin.json").canonicalize().is_ok_and(|there| there == plugin) {
            SkillLink::Linked
        } else if claude::passing(&self.plugin) {
            SkillLink::Homeless
        } else if self.own().is_some() {
            SkillLink::Moved
        } else if self.link.symlink_metadata().is_err_and(|error| error.kind() == ErrorKind::NotFound) {
            SkillLink::Missing
        } else {
            SkillLink::Other
        }
    }

    /// Where the link leads, if Pigeon made it.
    fn own(&self) -> Option<PathBuf> {
        let target = fs::read_link(&self.link).ok()?;
        let note = fs::read(&self.note).ok()?;
        note.split(|byte| *byte == 0).any(|made| made == target.as_os_str().as_bytes()).then_some(target)
    }

    /// In one step, so there is never half a note.
    fn remember(&self, targets: &[&Path]) -> Result<()> {
        if let Some(folder) = self.note.parent() {
            fs::create_dir_all(folder)?;
        }
        let new = self.note.with_extension("new");
        let note: Vec<u8> = targets.iter().flat_map(|target| [target.as_os_str().as_bytes(), b"\0"].concat()).collect();
        fs::write(&new, note)?;
        fs::rename(&new, &self.note)
    }

    fn add(&self, installed: &Installed) -> Result<()> {
        match installed {
            // Claude Code would not load the link beside it, also if it is turned off.
            Installed::On => return Ok(()),
            Installed::TurnedOff => return Err(Error::other("The plugin pigeon is turned off in Claude Code. Turn it on there with /plugin")),
            Installed::No => {}
        }
        match self.state() {
            SkillLink::Linked => Ok(()),
            SkillLink::Off => Err(Error::new(ErrorKind::NotFound, "This copy of Pigeon doesn't have the skill in it")),
            SkillLink::Homeless => Err(Error::other("Move Pigeon into your Applications folder first")),
            SkillLink::Other => Err(Error::new(ErrorKind::AlreadyExists, format!("{} is already there. Pigeon leaves it alone", self.link.display()))),
            SkillLink::Missing => {
                if let Some(folder) = self.link.parent() {
                    fs::create_dir_all(folder)?;
                }
                // First the note: a link without one could never be removed again.
                self.remember(&[&self.plugin])?;
                // Fails if something came there in between.
                symlink(&self.plugin, &self.link)
            }
            SkillLink::Moved => {
                let Some(old) = self.own() else { return Err(Error::other("The link has just changed. Try again")) };
                self.remember(&[&old, &self.plugin])?;
                self.take_away()?;
                symlink(&self.plugin, &self.link)?;
                self.remember(&[&self.plugin])
            }
        }
    }

    /// Only the link, never what it leads to.
    fn remove(&self) -> Result<()> {
        if self.link.symlink_metadata().is_err_and(|error| error.kind() == ErrorKind::NotFound) {
            return self.forget();
        }
        self.take_away()?;
        self.forget()
    }

    fn take_away(&self) -> Result<()> {
        if self.own().is_none() {
            return Err(Error::other(format!("Pigeon didn't make {}, so it stays", self.link.display())));
        }
        // It can't take a folder: for that there is another call.
        fs::remove_file(&self.link)
    }

    fn forget(&self) -> Result<()> {
        fs::remove_file(&self.note).or_else(|error| if error.kind() == ErrorKind::NotFound { Ok(()) } else { Err(error) })
    }
}

pub fn state(app: &AppHandle) -> SkillLink {
    Places::of(app).map_or(SkillLink::Off, |places| places.state())
}

fn places(app: &AppHandle) -> std::result::Result<Places, String> {
    Places::of(app).ok_or_else(|| "There is no home folder.".into())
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
        mac.places.remove().unwrap_err();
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
        let old = mac.places.plugin.clone();
        mac.moved_to("Pigeon 2.app");
        mac.places.remember(&[&old, &mac.places.plugin]).unwrap();
        assert_eq!(mac.places.state(), SkillLink::Moved);
        mac.add().unwrap();
        assert_eq!(mac.places.state(), SkillLink::Linked);
        mac.places.remove().unwrap();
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
}
