//! The skill and the hook, without Claude Code's installer: a link `~/.claude/skills/pigeon`
//! to the plugin inside the app. Claude Code loads what lies there by itself, and an update of
//! the app brings the new skill along.
//!
//! Not `claude plugin install`: that writes the user's whole `settings.json` anew, in its own
//! order. This link, and the folder `skills` if there is none, is all Pigeon ever writes in `~/.claude`.
//!
//! **Only a link Pigeon made itself is ever changed or removed.** Which one that is stands in
//! a note in the app's own folder. Whatever else has that name stays, also a broken link.
use std::fs;
use std::io::{Error, ErrorKind, Result};
use std::os::unix::ffi::OsStrExt;
use std::os::unix::fs::{MetadataExt, symlink};
use std::path::PathBuf;
use std::time::UNIX_EPOCH;

use serde::{Deserialize, Serialize};
use tauri::AppHandle;

use crate::claude::{self, Installed, lock, reachable_ancestors};

/// Which assistant's skill or plugin link to manage.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub enum Assistant {
    Claude,
    Codex,
    Antigravity,
}

/// Pigeon's own link in ~/.claude/skills, for those who don't have the plugin from Claude Code. `moved`: it leads to another copy of the app, mostly where it was before. `other`: something Pigeon didn't make has that name. `installed`: Claude Code has the plugin itself, no link is needed. `turnedOff`: it has it, but turned off, and then it would not load the link either. `homeless`: the app lies where it won't stay. `off`: this copy was built without the plugin, or runs with a `PIGEON_HOME` only, or Claude Code has its folder somewhere else (`CLAUDE_CONFIG_DIR`).
#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub enum SkillLink {
    Off,
    Homeless,
    Missing,
    Moved,
    Other,
    Linked,
    Installed,
    TurnedOff,
}

pub struct Places {
    /// In the app.
    plugin: PathBuf,
    marker: &'static str,
    link: PathBuf,
    /// Number of parent folders under home to check for unmounted disks.
    depth: usize,
    /// The mark of the link that Pigeon made.
    note: PathBuf,
}

impl Places {
    fn of(app: &AppHandle) -> Option<Places> {
        Some(Places {
            marker: ".claude-plugin/plugin.json",
            plugin: std::env::current_exe().ok()?.parent()?.parent()?.join("Resources/plugin"),
            link: claude::home()?.join(".claude/skills/pigeon"),
            depth: 2,
            note: claude::own_folder(app)?.join("skill-link"),
        })
    }

    fn codex(app: &AppHandle) -> Option<Places> {
        Some(Places {
            marker: "SKILL.md",
            plugin: std::env::current_exe().ok()?.parent()?.parent()?.join("Resources/codex"),
            link: claude::home()?.join(".agents/skills/pigeon"),
            depth: 2,
            note: claude::own_folder(app)?.join("codex-link"),
        })
    }

    fn antigravity(app: &AppHandle) -> Option<Places> {
        Some(Places {
            marker: "plugin.json",
            plugin: std::env::current_exe().ok()?.parent()?.parent()?.join("Resources/antigravity"),
            link: claude::home()?.join(".gemini/config/plugins/pigeon"),
            depth: 3,
            note: claude::own_folder(app)?.join("antigravity-link"),
        })
    }

    fn state(&self) -> SkillLink {
        let Ok(plugin) = self.plugin.join(self.marker).canonicalize() else { return SkillLink::Off };
        if self.link.join(self.marker).canonicalize().is_ok_and(|there| there == plugin) {
            SkillLink::Linked
        } else if claude::passing(&self.plugin) {
            SkillLink::Homeless
        } else if self.is_own() {
            SkillLink::Moved
        } else if self.link.symlink_metadata().is_ok() {
            SkillLink::Other
        } else {
            // Also if the folder can't be opened. A click then says why.
            SkillLink::Missing
        }
    }

    fn state_beside(&self, installed: &Installed) -> SkillLink {
        match installed {
            Installed::On => SkillLink::Installed,
            Installed::TurnedOff => SkillLink::TurnedOff,
            Installed::No => self.state(),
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

    fn add(&self, installed: &Installed) -> Result<()> {
        match installed {
            // Claude Code would not load the link beside it, also if it is turned off.
            Installed::On => return Ok(()),
            Installed::TurnedOff => return Err(Error::other("The plugin pigeon is turned off in Claude Code. Turn it on there with /plugin")),
            Installed::No => {}
        }
        let _lock = lock(&self.note)?;
        reachable_ancestors(&self.link, self.depth)?;
        match self.state() {
            SkillLink::Linked | SkillLink::Installed | SkillLink::TurnedOff => Ok(()),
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
        let _lock = lock(&self.note)?;
        reachable_ancestors(&self.link, self.depth)?;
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

/// How it is, and whether there is something of Pigeon's to take back, also beside the plugin from Claude Code.
pub fn state(app: &AppHandle) -> (SkillLink, bool) {
    // Claude Code then looks somewhere else, and only `~/.claude` is known here.
    let elsewhere = std::env::var_os("CLAUDE_CONFIG_DIR").is_some_and(|folder| !folder.is_empty());
    Places::of(app).map_or((SkillLink::Off, false), |places| (if elsewhere { SkillLink::Off } else { places.state_beside(&claude::installed()) }, places.is_own()))
}

pub fn codex_state(app: &AppHandle) -> (SkillLink, bool) {
    Places::codex(app).map_or((SkillLink::Off, false), |places| (places.state(), places.is_own()))
}

pub fn antigravity_state(app: &AppHandle) -> (SkillLink, bool) {
    Places::antigravity(app).map_or((SkillLink::Off, false), |places| (places.state(), places.is_own()))
}

fn places(app: &AppHandle, assistant: Assistant) -> std::result::Result<Places, String> {
    match assistant {
        Assistant::Claude => Places::of(app),
        Assistant::Codex => Places::codex(app),
        Assistant::Antigravity => Places::antigravity(app),
    }
    .ok_or_else(|| claude::NO_HOME.into())
}

/// Only when the user clicks.
#[tauri::command(async)]
pub fn link_skill(app: AppHandle, assistant: Assistant) -> std::result::Result<(), String> {
    let installed = match assistant {
        Assistant::Claude => claude::installed(),
        Assistant::Codex | Assistant::Antigravity => Installed::No,
    };
    places(&app, assistant)?.add(&installed).map_err(|error| error.to_string())
}

/// Only when the user clicks.
#[tauri::command(async)]
pub fn unlink_skill(app: AppHandle, assistant: Assistant) -> std::result::Result<(), String> {
    places(&app, assistant)?.remove().map_err(|error| error.to_string())
}

/// So that the user can look at what is in the way.
#[tauri::command(async)]
pub fn show_skill_link(app: AppHandle, assistant: Assistant) -> std::result::Result<(), String> {
    let place = places(&app, assistant)?.link;
    std::process::Command::new("/usr/bin/open").arg("-R").arg(place).status().map(drop).map_err(|error| error.to_string())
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
        let places = Places { marker: ".claude-plugin/plugin.json", plugin: app(&root, "Pigeon.app"), link: root.join(".claude/skills/pigeon"), depth: 2, note: root.join("own/skill-link") };
        Mac { root, places, _folder: folder }
    }

    #[test]
    fn codex_antigravity_and_claude_links_are_independent() {
        let mac = mac();
        let codex = Places {
            marker: "SKILL.md",
            plugin: mac.root.join("Pigeon.app/Contents/Resources/codex"),
            link: mac.root.join(".agents/skills/pigeon"),
            depth: 2,
            note: mac.root.join("own/codex-link"),
        };
        let antigravity = Places {
            marker: "plugin.json",
            plugin: mac.root.join("Pigeon.app/Contents/Resources/antigravity"),
            link: mac.root.join(".gemini/config/plugins/pigeon"),
            depth: 3,
            note: mac.root.join("own/antigravity-link"),
        };
        fs::create_dir_all(&codex.plugin).unwrap();
        fs::write(codex.plugin.join("SKILL.md"), "Codex").unwrap();
        fs::create_dir_all(&antigravity.plugin).unwrap();
        fs::write(antigravity.plugin.join("plugin.json"), r#"{"name":"pigeon"}"#).unwrap();
        mac.add().unwrap();
        codex.add(&Installed::No).unwrap();
        antigravity.add(&Installed::No).unwrap();
        assert_eq!(codex.state(), SkillLink::Linked);
        assert_eq!(antigravity.state(), SkillLink::Linked);
        assert!(codex.is_own() && antigravity.is_own() && mac.places.is_own());
        codex.remove().unwrap();
        assert_eq!(mac.places.state(), SkillLink::Linked);
        assert_eq!(antigravity.state(), SkillLink::Linked);
        antigravity.remove().unwrap();
        assert_eq!(mac.places.state(), SkillLink::Linked);
        fs::create_dir(&codex.link).unwrap();
        fs::create_dir(&antigravity.link).unwrap();
        assert_eq!(codex.state(), SkillLink::Other);
        assert_eq!(antigravity.state(), SkillLink::Other);
        assert!(codex.add(&Installed::No).is_err());
        assert!(codex.remove().is_err());
        assert!(antigravity.add(&Installed::No).is_err());
        assert!(antigravity.remove().is_err());
        assert!(codex.link.is_dir() && antigravity.link.is_dir());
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
        assert!(!mac.places.is_own());
        mac.places.add(&Installed::TurnedOff).unwrap_err();
        assert_eq!(mac.places.state_beside(&Installed::On), SkillLink::Installed);
        assert_eq!(mac.places.state_beside(&Installed::TurnedOff), SkillLink::TurnedOff);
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
    fn an_unmounted_gemini_folder_protects_antigravity_link() {
        let mac = mac();
        let antigravity = Places {
            marker: "plugin.json",
            plugin: mac.root.join("Pigeon.app/Contents/Resources/antigravity"),
            link: mac.root.join(".gemini/config/plugins/pigeon"),
            depth: 3,
            note: mac.root.join("own/antigravity-link"),
        };
        fs::create_dir_all(&antigravity.plugin).unwrap();
        fs::write(antigravity.plugin.join("plugin.json"), r#"{"name":"pigeon"}"#).unwrap();
        let disk = mac.root.join("gemini-disk");
        fs::create_dir_all(disk.join("config/plugins")).unwrap();
        symlink(&disk, mac.root.join(".gemini")).unwrap();
        antigravity.add(&Installed::No).unwrap();
        fs::rename(&disk, mac.root.join("gemini-unplugged")).unwrap();
        assert!(antigravity.remove().unwrap_err().to_string().contains("can't be reached right now"));
        assert!(antigravity.add(&Installed::No).unwrap_err().to_string().contains("can't be reached right now"));
        assert!(!disk.exists(), "nothing is made in its place");
        fs::rename(mac.root.join("gemini-unplugged"), &disk).unwrap();
        antigravity.remove().unwrap();
        assert_eq!(antigravity.state(), SkillLink::Missing);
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
