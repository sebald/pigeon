//! The command `pigeon` for Claude sessions: a link `~/.local/bin/pigeon` to the one inside the
//! app, so an update of the app brings the new command along.
//!
//! **Disconnecting only undoes what connecting did.** That stands in a note in the app's own
//! folder, written before the first change: which links Pigeon made, and what of the user's was
//! there and is kept beside it as `pigeon-before`. Whatever the note doesn't know is the user's.
use std::fs;
use std::io::{Error, ErrorKind, Result};
use std::os::unix::fs::{MetadataExt, symlink};
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

use serde::{Deserialize, Serialize};
use tauri::AppHandle;

use crate::claude::{self, NO_HOME, lock, passing, reachable};

/// The command `pigeon` for sessions. `linked`: it is the one inside the app. `missing`: nothing is there, or only a link of Pigeon's that leads nowhere since the app was moved. `other`: something else has that name, and what it is, only the user knows. `homeless`: the app lies where it won't stay, in its disk image or where the Mac runs a fresh download. `off`: this copy was built without it.
#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub enum Command {
    Off,
    Homeless,
    Missing,
    Other,
    Linked,
}

#[derive(Debug, Default, PartialEq, Serialize, Deserialize)]
struct Note {
    /// Where links lead that Pigeon made. Two while one replaces the other.
    links: Vec<PathBuf>,
    kept: Option<Thing>,
}

/// Something of the user's, so that it is known again under its other name.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
enum Thing {
    /// Its number on the disk and when it was made. Both stay when it gets another name.
    File { number: u64, made: u128 },
    Link(PathBuf),
}

impl Thing {
    fn at(path: &Path) -> Option<Thing> {
        let there = path.symlink_metadata().ok()?;
        if there.is_symlink() {
            return Some(Thing::Link(fs::read_link(path).ok()?));
        }
        let made = there.created().ok()?.duration_since(UNIX_EPOCH).ok()?.as_nanos();
        Some(Thing::File { number: there.ino(), made })
    }
}

pub struct Place {
    /// In the app.
    inside: PathBuf,
    /// Where sessions look.
    link: PathBuf,
    note: PathBuf,
}

impl Place {
    fn of(app: &AppHandle) -> Option<Place> {
        Some(Place {
            inside: std::env::current_exe().ok()?.parent()?.join("pigeon"),
            link: claude::home()?.join(".local/bin/pigeon"),
            note: claude::own_folder(app)?.join("command-link.json"),
        })
    }

    fn before(&self) -> PathBuf {
        self.link.with_file_name("pigeon-before")
    }

    fn state(&self) -> Command {
        let Ok(real) = self.inside.canonicalize() else { return Command::Off };
        if self.link.canonicalize().is_ok_and(|there| there == real) {
            Command::Linked
        } else if passing(&self.inside) {
            Command::Homeless
        } else if self.link.symlink_metadata().is_ok() && !self.is_own() {
            Command::Other
        } else {
            Command::Missing
        }
    }

    /// A link from before there was a note has to lead right to the program in this app.
    fn is_own(&self) -> bool {
        let Ok(target) = fs::read_link(&self.link) else { return false };
        let right_there = target.symlink_metadata().is_ok_and(|there| there.is_file());
        let to_this_app = right_there && self.inside.canonicalize().is_ok_and(|real| target.canonicalize().is_ok_and(|there| there == real));
        to_this_app || self.noted().links.contains(&target)
    }

    /// One that can't be read knows nothing, so nothing is brought back or taken for Pigeon's.
    fn noted(&self) -> Note {
        fs::read(&self.note).ok().and_then(|note| serde_json::from_slice(&note).ok()).unwrap_or_default()
    }

    /// In one step, so there is never half a note.
    fn remember(&self, note: &Note) -> Result<()> {
        let new = self.note.with_extension("new");
        fs::write(&new, serde_json::to_vec(note)?)?;
        fs::rename(new, &self.note)
    }

    /// There is never a moment without the command. If something else puts a file there between
    /// the look and the last step, it is replaced: that gap is a few milliseconds and stays.
    fn add(&self) -> Result<()> {
        let _lock = lock(&self.note)?;
        reachable(&self.link)?;
        match self.state() {
            Command::Linked => return self.know_an_old_one(),
            Command::Off => return Err(Error::new(ErrorKind::NotFound, "This copy of Pigeon doesn't have the command in it")),
            Command::Homeless => return Err(Error::other("Move Pigeon into your Applications folder first")),
            Command::Missing | Command::Other => {}
        }
        if self.link.is_dir() {
            return Err(Error::other(format!("{} is a folder. Pigeon leaves it alone", self.link.display())));
        }
        if let Some(folder) = self.link.parent() {
            fs::create_dir_all(folder)?;
        }
        let before = self.before();
        let old = self.noted();
        let theirs = if self.is_own() { None } else { Thing::at(&self.link) };
        let beside = Thing::at(&before);
        // Kept already: by a try that was stopped, or since the app was moved.
        let known = beside.is_some() && beside == old.kept;
        if theirs.is_some() && beside.is_some() && !(known && theirs == beside) {
            return Err(Error::new(ErrorKind::AlreadyExists, format!("{} is in the way", before.display())));
        }
        let kept = if known { beside.clone() } else { theirs.clone() };
        let mut links = old.links;
        links.retain(|link| *link != self.inside);
        links.push(self.inside.clone());
        self.remember(&Note { links, kept: kept.clone() })?;
        if beside.is_none() {
            match &theirs {
                Some(Thing::Link(target)) => symlink(target, &before)?,
                Some(Thing::File { .. }) => fs::hard_link(&self.link, &before)?,
                None => {}
            }
        }
        let new = self.link.with_file_name(".pigeon-new");
        if new.is_symlink() {
            fs::remove_file(&new)?;
        }
        symlink(&self.inside, &new)?;
        fs::rename(&new, &self.link).inspect_err(|_| drop(fs::remove_file(&new)))?;
        self.remember(&Note { links: vec![self.inside.clone()], kept })
    }

    /// A link from before there was a note. Without one it would count as the user's once the app
    /// is moved. Whose a `pigeon-before` beside it is, nobody knows, so it stays the user's.
    fn know_an_old_one(&self) -> Result<()> {
        let mut note = self.noted();
        let target = fs::read_link(&self.link)?;
        if !self.is_own() || note.links.contains(&target) {
            return Ok(());
        }
        note.links.push(target);
        self.remember(&note)
    }

    /// Only Pigeon's link, and what it had put aside comes back.
    fn remove(&self) -> Result<()> {
        let _lock = lock(&self.note)?;
        reachable(&self.link)?;
        if self.link.symlink_metadata().is_err_and(|error| error.kind() == ErrorKind::NotFound) {
            return Ok(());
        }
        if !self.is_own() {
            return Err(Error::other(format!("Pigeon didn't make {}, so it stays", self.link.display())));
        }
        let kept = self.noted().kept;
        if kept.is_some() && Thing::at(&self.before()) == kept {
            fs::rename(self.before(), &self.link)?;
        } else {
            fs::remove_file(&self.link)?;
        }
        fs::remove_file(&self.note).or_else(|error| if error.kind() == ErrorKind::NotFound { Ok(()) } else { Err(error) })
    }
}

/// How it is, and whether there is something of Pigeon's to take back.
pub fn state(app: &AppHandle) -> (Command, bool) {
    Place::of(app).map_or((Command::Off, false), |place| (place.state(), place.is_own()))
}

/// Only when the user clicks.
#[tauri::command(async)]
pub fn link_command(app: AppHandle) -> std::result::Result<(), String> {
    Place::of(&app).ok_or(NO_HOME)?.add().map_err(|error| error.to_string())
}

/// Only when the user clicks.
#[tauri::command(async)]
pub fn unlink_command(app: AppHandle) -> std::result::Result<(), String> {
    Place::of(&app).ok_or(NO_HOME)?.remove().map_err(|error| error.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    struct Mac {
        root: PathBuf,
        place: Place,
        _folder: tempfile::TempDir,
    }

    fn app(root: &Path, name: &str) -> PathBuf {
        let inside = root.join(name).join("Contents/MacOS/pigeon");
        fs::create_dir_all(inside.parent().unwrap()).unwrap();
        fs::write(&inside, "new").unwrap();
        inside
    }

    fn mac() -> Mac {
        let folder = tempfile::tempdir().unwrap();
        let root = folder.path().canonicalize().unwrap();
        fs::create_dir_all(root.join(".local/bin")).unwrap();
        let place = Place { inside: app(&root, "Pigeon.app"), link: root.join(".local/bin/pigeon"), note: root.join("own/command-link.json") };
        Mac { root, place, _folder: folder }
    }

    impl Mac {
        /// All that is in ~/.local/bin: names, contents and where links lead.
        fn bin(&self) -> Vec<(String, Option<PathBuf>, Option<String>)> {
            let mut all: Vec<_> = fs::read_dir(self.root.join(".local/bin")).unwrap().map(|entry| {
                let path = entry.unwrap().path();
                (path.file_name().unwrap().to_string_lossy().into_owned(), fs::read_link(&path).ok(), fs::read_to_string(&path).ok())
            }).collect();
            all.sort();
            all
        }
    }

    type Make = fn(&Mac);
    /// What a user can have there.
    const THEIRS: [(&str, Make); 6] = [
        ("nothing", |_| {}),
        ("a program", |mac| fs::write(&mac.place.link, "mine").unwrap()),
        ("a link", |mac| symlink("/bin/ls", &mac.place.link).unwrap()),
        ("a relative link", |mac| symlink("../../mine", &mac.place.link).unwrap()),
        ("a link to a disk that is away", |mac| symlink("/Volumes/Work/Pigeon.app/Contents/MacOS/pigeon", &mac.place.link).unwrap()),
        ("a link to another copy that works", |mac| symlink(app(&mac.root, "Mine.app"), &mac.place.link).unwrap()),
    ];

    #[test]
    fn whatever_was_there_comes_back_as_it_was() {
        for (what, make) in THEIRS {
            let mac = mac();
            make(&mac);
            let was = mac.bin();
            assert_eq!(mac.place.state(), if what == "nothing" { Command::Missing } else { Command::Other }, "{what}");
            mac.place.add().unwrap();
            mac.place.add().unwrap();
            assert_eq!(mac.place.state(), Command::Linked, "{what}");
            assert_eq!(mac.bin().len(), was.len() + 1, "{what}");
            mac.place.remove().unwrap();
            assert_eq!(mac.bin(), was, "{what}");
            assert!(mac.place.inside.exists() && !mac.place.note.exists(), "{what}");
        }
    }

    #[test]
    fn a_pigeon_before_that_pigeon_did_not_put_there_stays() {
        let mac = mac();
        fs::write(mac.place.before(), "mine").unwrap();
        let was = mac.bin();
        mac.place.add().unwrap();
        mac.place.remove().unwrap();
        assert_eq!(mac.bin(), was);
        // Then there is no room for another one.
        fs::write(&mac.place.link, "mine too").unwrap();
        let was = mac.bin();
        assert!(mac.place.add().unwrap_err().to_string().contains("pigeon-before is in the way"));
        assert_eq!(mac.bin(), was);
    }

    #[test]
    fn a_link_from_before_there_was_a_note_goes_and_brings_nothing_back() {
        let mac = mac();
        symlink(&mac.place.inside, &mac.place.link).unwrap();
        fs::write(mac.place.before(), "mine").unwrap();
        assert!(mac.place.is_own());
        mac.place.remove().unwrap();
        assert_eq!(mac.bin(), [("pigeon-before".into(), None, Some("mine".into()))]);
    }

    #[test]
    fn a_link_from_before_there_was_a_note_gets_one_when_connecting() {
        let mut mac = mac();
        symlink(&mac.place.inside, &mac.place.link).unwrap();
        fs::write(mac.place.before(), "whose?").unwrap();
        mac.place.add().unwrap();
        assert_eq!(mac.place.noted(), Note { links: vec![mac.place.inside.clone()], kept: None });
        fs::rename(mac.root.join("Pigeon.app"), mac.root.join("New.app")).unwrap();
        mac.place.inside = mac.root.join("New.app/Contents/MacOS/pigeon");
        assert_eq!((mac.place.state(), mac.place.is_own()), (Command::Missing, true));
        mac.place.add().unwrap();
        mac.place.remove().unwrap();
        assert_eq!(mac.bin(), [("pigeon-before".into(), None, Some("whose?".into()))]);
    }

    #[test]
    fn both_wait_for_the_lock() {
        for adds in [true, false] {
            let mac = mac();
            if !adds {
                mac.place.add().unwrap();
            }
            let was = mac.bin();
            let held = lock(&mac.place.note).unwrap();
            std::thread::scope(|threads| {
                let click = threads.spawn(|| if adds { mac.place.add() } else { mac.place.remove() });
                std::thread::sleep(std::time::Duration::from_millis(150));
                assert!(!click.is_finished() && mac.bin() == was);
                drop(held);
                click.join().unwrap().unwrap();
            });
            assert_ne!(mac.bin(), was);
        }
    }

    #[test]
    fn a_folder_on_a_disk_that_is_away_is_not_an_empty_one() {
        let mac = mac();
        fs::remove_dir(mac.root.join(".local/bin")).unwrap();
        symlink("/Volumes/Work/bin", mac.root.join(".local/bin")).unwrap();
        for done in [mac.place.add(), mac.place.remove()] {
            assert!(done.unwrap_err().to_string().contains("can't be reached right now"));
        }
        assert!(!mac.place.note.exists());
    }

    #[test]
    fn the_app_was_moved() {
        for repair in [true, false] {
            let mut mac = mac();
            fs::write(&mac.place.link, "mine").unwrap();
            let was = mac.bin();
            mac.place.add().unwrap();
            fs::rename(mac.root.join("Pigeon.app"), mac.root.join("New.app")).unwrap();
            mac.place.inside = mac.root.join("New.app/Contents/MacOS/pigeon");
            assert_eq!((mac.place.state(), mac.place.is_own()), (Command::Missing, true));
            if repair {
                mac.place.add().unwrap();
                assert_eq!(mac.place.state(), Command::Linked);
            }
            mac.place.remove().unwrap();
            assert_eq!(mac.bin(), was);
        }
    }

    /// The states that a kill leaves, made by hand. Each time the next click goes on from there.
    #[test]
    fn stopped_after_each_step() {
        for (what, make) in THEIRS {
            for step in 1..=3 {
                let mac = mac();
                make(&mac);
                let was = mac.bin();
                let kept = Thing::at(&mac.place.link);
                fs::create_dir_all(mac.place.note.parent().unwrap()).unwrap();
                mac.place.remember(&Note { links: vec![mac.place.inside.clone()], kept: kept.clone() }).unwrap();
                if step >= 2 {
                    match kept {
                        Some(Thing::Link(target)) => symlink(target, mac.place.before()).unwrap(),
                        Some(Thing::File { .. }) => fs::hard_link(&mac.place.link, mac.place.before()).unwrap(),
                        None => {}
                    }
                }
                if step >= 3 {
                    symlink(&mac.place.inside, mac.place.link.with_file_name(".pigeon-new")).unwrap();
                }
                mac.place.add().unwrap();
                assert_eq!(mac.place.state(), Command::Linked, "{what} {step}");
                mac.place.remove().unwrap();
                assert_eq!(mac.bin(), was, "{what} {step}");
            }
        }
    }

    #[test]
    fn without_a_note_nothing_is_changed() {
        for (what, make) in THEIRS {
            let mac = mac();
            make(&mac);
            let was = mac.bin();
            fs::create_dir_all(mac.place.note.with_extension("new")).unwrap();
            mac.place.add().unwrap_err();
            assert_eq!(mac.bin(), was, "{what}");
        }
    }

    #[test]
    fn what_the_user_put_there_later_stays() {
        let mac = mac();
        mac.place.remove().unwrap();
        mac.place.add().unwrap();
        fs::remove_file(&mac.place.link).unwrap();
        fs::write(&mac.place.link, "mine").unwrap();
        let was = mac.bin();
        assert!(!mac.place.is_own());
        mac.place.remove().unwrap_err();
        assert_eq!(mac.bin(), was);
    }

    #[test]
    fn a_folder_or_a_link_to_one_stays() {
        let make: [Make; 2] = [|mac| fs::create_dir(&mac.place.link).unwrap(), |mac| symlink("/usr", &mac.place.link).unwrap()];
        for make in make {
            let mac = mac();
            make(&mac);
            let was = mac.bin();
            assert_eq!(mac.place.state(), Command::Other);
            assert!(mac.place.add().unwrap_err().to_string().contains("is a folder"));
            mac.place.remove().unwrap_err();
            assert_eq!(mac.bin(), was);
        }
    }

    #[test]
    fn the_app_can_be_opened_by_another_path() {
        let mut mac = mac();
        mac.place.add().unwrap();
        symlink(mac.root.join("Pigeon.app"), mac.root.join("Alias.app")).unwrap();
        mac.place.inside = mac.root.join("Alias.app/Contents/MacOS/pigeon");
        assert_eq!((mac.place.state(), mac.place.is_own()), (Command::Linked, true));
        mac.place.remove().unwrap();
        // By a link of the user's in between it works too, but that one isn't Pigeon's.
        symlink(&mac.place.inside, mac.root.join("mine")).unwrap();
        symlink(mac.root.join("mine"), &mac.place.link).unwrap();
        assert_eq!((mac.place.state(), mac.place.is_own()), (Command::Linked, false));
        mac.place.remove().unwrap_err();
    }

    #[test]
    fn several_at_once_lose_nothing() {
        for both_remove in [true, false] {
            for _ in 0..50 {
                let mac = mac();
                fs::write(&mac.place.link, "mine").unwrap();
                let was = mac.bin();
                mac.place.add().unwrap();
                let gate = std::sync::Barrier::new(2);
                std::thread::scope(|threads| {
                    threads.spawn(|| { gate.wait(); let _ = mac.place.remove(); });
                    threads.spawn(|| { gate.wait(); let _ = if both_remove { mac.place.remove() } else { mac.place.add() }; });
                });
                if mac.place.is_own() {
                    mac.place.remove().unwrap();
                }
                assert_eq!(mac.bin(), was);
            }
        }
    }

    #[test]
    fn an_update_needs_nothing_and_a_place_that_goes_away_gets_no_link() {
        let mut mac = mac();
        mac.place.add().unwrap();
        fs::remove_file(&mac.place.inside).unwrap();
        assert_eq!(mac.place.state(), Command::Off);
        fs::write(&mac.place.inside, "newer").unwrap();
        assert_eq!(fs::read_to_string(&mac.place.link).unwrap(), "newer");
        mac.place.remove().unwrap();
        mac.place.inside = app(&mac.root, "AppTranslocation");
        assert_eq!(mac.place.state(), Command::Homeless);
        mac.place.add().unwrap_err();
        assert!(mac.bin().is_empty());
    }
}
