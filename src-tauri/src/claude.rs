//! What Claude sessions need besides the app: the command `pigeon` and the skills.
//!
//! The command lies inside the app, and `~/.local/bin/pigeon` only points to it. So an update
//! of the app brings the new command along. If Claude Code has installed the skills, here is
//! only read which version it has. How they get there without it: `skill_link.rs`.
use std::fs;
use std::io::{Error, ErrorKind, Result};
use std::os::unix::fs::symlink;
use std::path::{Path, PathBuf};

use serde::Serialize;
use serde_json::Value;

/// The skills that belong to this version of the app.
const OURS: &str = include_str!("../../plugin/.claude-plugin/plugin.json");

/// The same as `Command` in src/bridge.ts.
#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Command {
    /// This copy of the app was built without it.
    Off,
    /// The app lies where it won't stay: in its disk image, or where the Mac runs a fresh download.
    Homeless,
    Missing,
    /// Something of that name is there, but it isn't the one in the app.
    Other,
    Linked,
}

/// The same as `Skills` in src/bridge.ts.
#[derive(Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase", tag = "state")]
pub enum Skills {
    Missing,
    /// Claude Code's list is there, but it can't be read.
    Unknown,
    Latest { version: String },
    Old { version: String, next: String, id: String },
}

pub fn home() -> Option<PathBuf> {
    std::env::var_os("HOME").filter(|home| !home.is_empty()).map(PathBuf::from)
}

fn inside() -> Option<PathBuf> {
    Some(std::env::current_exe().ok()?.parent()?.join("pigeon"))
}

fn place(home: &Path) -> PathBuf {
    home.join(".local/bin/pigeon")
}

pub fn command() -> Command {
    match (inside(), home()) {
        (Some(inside), Some(home)) => command_at(&inside, &place(&home)),
        _ => Command::Off,
    }
}

/// A disk image, or the place where the Mac runs a fresh download. Both go away.
pub fn passing(inside: &Path) -> bool {
    inside.starts_with("/Volumes") || inside.components().any(|part| part.as_os_str() == "AppTranslocation")
}

fn command_at(inside: &Path, place: &Path) -> Command {
    let Ok(real) = inside.canonicalize() else { return Command::Off };
    if place.canonicalize().is_ok_and(|there| there == real) {
        Command::Linked
    } else if passing(inside) {
        Command::Homeless
    } else if place.symlink_metadata().is_ok() {
        Command::Other
    } else {
        Command::Missing
    }
}

/// Only when the user clicks.
#[tauri::command(async)]
pub fn link_command() -> std::result::Result<(), String> {
    let (Some(inside), Some(home)) = (inside(), home()) else {
        return Err("There is no home folder.".into());
    };
    link(&inside, &place(&home)).map_err(|error| error.to_string())
}

/// A file that was there is kept next to it as `pigeon-before`. There is never a moment without the command.
fn link(inside: &Path, place: &Path) -> Result<()> {
    match command_at(inside, place) {
        Command::Linked => return Ok(()),
        Command::Off => return Err(Error::new(ErrorKind::NotFound, "This copy of Pigeon doesn't have the command in it")),
        Command::Homeless => return Err(Error::other("Move Pigeon into your Applications folder first")),
        Command::Missing | Command::Other => {}
    }
    if place.is_dir() {
        return Err(Error::other(format!("{} is a folder", place.display())));
    }
    if let Some(folder) = place.parent() {
        fs::create_dir_all(folder)?;
    }
    if place.symlink_metadata().is_ok_and(|there| there.is_file()) {
        let before = place.with_file_name("pigeon-before");
        if before.symlink_metadata().is_ok() {
            return Err(Error::new(ErrorKind::AlreadyExists, format!("{} is in the way", before.display())));
        }
        fs::hard_link(place, before)?;
    }
    let new = place.with_file_name(format!(".pigeon-{}", std::process::id()));
    let _ = fs::remove_file(&new);
    symlink(inside, &new)?;
    fs::rename(&new, place).inspect_err(|_| drop(fs::remove_file(&new)))
}

pub fn skills() -> Skills {
    home().map_or(Skills::Unknown, |home| skills_in(&home.join(".claude/plugins"), OURS))
}

/// The newest one is the one that came with the app, or the one Claude Code has already heard of.
fn skills_in(plugins: &Path, ours: &str) -> Skills {
    let list = match fs::read_to_string(plugins.join("installed_plugins.json")) {
        Ok(list) => list,
        Err(error) if error.kind() == ErrorKind::NotFound => return Skills::Missing,
        Err(_) => return Skills::Unknown,
    };
    let list: Value = serde_json::from_str(&list).unwrap_or_default();
    let Some(list) = list["plugins"].as_object() else { return Skills::Unknown };
    let Some((id, copies)) = list.iter().find(|(id, _)| id.starts_with("pigeon@")) else { return Skills::Missing };
    // It can be installed for single projects too. Then the oldest one counts.
    let copies = copies.as_array().map_or(&[][..], Vec::as_slice);
    if copies.is_empty() {
        return Skills::Missing;
    }
    let versions: Option<Vec<_>> = copies.iter().map(|copy| parse(copy["version"].as_str()?)).collect();
    let Some(installed) = versions.and_then(|all| all.into_iter().min()) else { return Skills::Unknown };

    let heard = plugins.join("marketplaces").join(&id["pigeon@".len()..]).join("plugin/.claude-plugin/plugin.json");
    let heard = fs::read_to_string(heard).ok().and_then(|plugin| version_of(&plugin));
    let next = heard.into_iter().chain(version_of(ours)).max().unwrap_or(installed);
    if next > installed {
        Skills::Old { version: words(installed), next: words(next), id: id.clone() }
    } else {
        Skills::Latest { version: words(installed) }
    }
}

/// Whether Claude Code has the plugin for all projects. Then it is the one that counts.
#[derive(Debug, PartialEq)]
pub enum Installed {
    No,
    On,
    TurnedOff,
}

pub fn installed() -> Installed {
    home().map_or(Installed::No, |home| installed_in(&home.join(".claude")))
}

fn installed_in(claude: &Path) -> Installed {
    let read = |file: &str| -> Value { fs::read(claude.join(file)).ok().and_then(|json| serde_json::from_slice(&json).ok()).unwrap_or_default() };
    let list = read("plugins/installed_plugins.json");
    let everywhere = |copies: &Value| copies.as_array().is_some_and(|all| all.iter().any(|copy| copy["scope"] == "user"));
    let Some((id, _)) = list["plugins"].as_object().and_then(|all| all.iter().find(|(id, copies)| id.starts_with("pigeon@") && everywhere(copies))) else {
        return Installed::No;
    };
    if read("settings.json")["enabledPlugins"][id] == false { Installed::TurnedOff } else { Installed::On }
}

type Version = [u32; 3];

fn version_of(plugin: &str) -> Option<Version> {
    parse(serde_json::from_str::<Value>(plugin).ok()?["version"].as_str()?)
}

fn parse(version: &str) -> Option<Version> {
    let parts: Vec<u32> = version.split('.').map(|part| part.parse().ok()).collect::<Option<_>>()?;
    parts.try_into().ok()
}

fn words([major, minor, patch]: Version) -> String {
    format!("{major}.{minor}.{patch}")
}

#[cfg(test)]
mod tests {
    use super::*;

    struct Mac {
        _folder: tempfile::TempDir,
        inside: PathBuf,
        place: PathBuf,
    }

    fn mac() -> Mac {
        let folder = tempfile::tempdir().unwrap();
        let root = folder.path().canonicalize().unwrap();
        let inside = root.join("Pigeon.app/Contents/MacOS/pigeon");
        fs::create_dir_all(inside.parent().unwrap()).unwrap();
        fs::write(&inside, "new").unwrap();
        Mac { _folder: folder, inside, place: place(&root) }
    }

    #[test]
    fn a_link_is_made_where_nothing_was() {
        let mac = mac();
        assert_eq!(command_at(&mac.inside, &mac.place), Command::Missing);
        link(&mac.inside, &mac.place).unwrap();
        assert_eq!(command_at(&mac.inside, &mac.place), Command::Linked);
        link(&mac.inside, &mac.place).unwrap();
    }

    #[test]
    fn an_update_of_the_app_brings_the_new_command() {
        let mac = mac();
        link(&mac.inside, &mac.place).unwrap();
        fs::remove_file(&mac.inside).unwrap();
        fs::write(&mac.inside, "newer").unwrap();
        assert_eq!(fs::read_to_string(&mac.place).unwrap(), "newer");
        assert_eq!(command_at(&mac.inside, &mac.place), Command::Linked);
    }

    #[test]
    fn a_command_that_was_there_is_kept_next_to_it() {
        let mac = mac();
        fs::create_dir_all(mac.place.parent().unwrap()).unwrap();
        fs::write(&mac.place, "old").unwrap();
        assert_eq!(command_at(&mac.inside, &mac.place), Command::Other);
        link(&mac.inside, &mac.place).unwrap();
        assert_eq!(fs::read_to_string(&mac.place).unwrap(), "new");
        assert_eq!(fs::read_to_string(mac.place.with_file_name("pigeon-before")).unwrap(), "old");
        assert_eq!(fs::read_dir(mac.place.parent().unwrap()).unwrap().count(), 2);
    }

    #[test]
    fn what_was_kept_is_never_overwritten() {
        let mac = mac();
        fs::create_dir_all(mac.place.parent().unwrap()).unwrap();
        fs::write(&mac.place, "old").unwrap();
        fs::write(mac.place.with_file_name("pigeon-before"), "older").unwrap();
        link(&mac.inside, &mac.place).unwrap_err();
        assert_eq!(fs::read_to_string(&mac.place).unwrap(), "old");
        assert_eq!(fs::read_to_string(mac.place.with_file_name("pigeon-before")).unwrap(), "older");
    }

    #[test]
    fn a_link_to_an_app_that_is_gone_is_replaced() {
        let mac = mac();
        fs::create_dir_all(mac.place.parent().unwrap()).unwrap();
        symlink("/nowhere/pigeon", &mac.place).unwrap();
        assert_eq!(command_at(&mac.inside, &mac.place), Command::Other);
        link(&mac.inside, &mac.place).unwrap();
        assert_eq!(command_at(&mac.inside, &mac.place), Command::Linked);
    }

    #[test]
    fn no_link_to_a_place_that_goes_away() {
        let mac = mac();
        let passing = mac.inside.ancestors().nth(4).unwrap().join("AppTranslocation/pigeon");
        fs::create_dir_all(passing.parent().unwrap()).unwrap();
        fs::write(&passing, "new").unwrap();
        assert_eq!(command_at(&passing, &mac.place), Command::Homeless);
        link(&passing, &mac.place).unwrap_err();
        assert!(mac.place.symlink_metadata().is_err());
    }

    #[test]
    fn an_app_without_the_command_offers_nothing() {
        let mac = mac();
        fs::remove_file(&mac.inside).unwrap();
        assert_eq!(command_at(&mac.inside, &mac.place), Command::Off);
        link(&mac.inside, &mac.place).unwrap_err();
    }

    fn plugins(list: &str, heard: Option<&str>) -> tempfile::TempDir {
        let folder = tempfile::tempdir().unwrap();
        fs::write(folder.path().join("installed_plugins.json"), list).unwrap();
        if let Some(version) = heard {
            let at = folder.path().join("marketplaces/pigeon/plugin/.claude-plugin");
            fs::create_dir_all(&at).unwrap();
            fs::write(at.join("plugin.json"), plugin(version)).unwrap();
        }
        folder
    }

    fn plugin(version: &str) -> String {
        format!(r#"{{ "version": "{version}" }}"#)
    }

    fn installed(versions: &[&str]) -> String {
        let copies: Vec<_> = versions.iter().map(|version| plugin(version)).collect();
        format!(r#"{{ "version": 2, "plugins": {{ "other@x": [], "pigeon@pigeon": [{}] }} }}"#, copies.join(","))
    }

    fn old(version: &str, next: &str) -> Skills {
        Skills::Old { version: version.into(), next: next.into(), id: "pigeon@pigeon".into() }
    }

    #[test]
    fn skills_are_compared_with_the_app_and_with_what_claude_code_has_heard_of() {
        let look = |list: &str, heard, ours| skills_in(plugins(list, heard).path(), &plugin(ours));
        let latest = |version: &str| Skills::Latest { version: version.into() };
        assert_eq!(look(&installed(&["0.2.0"]), None, "0.2.0"), latest("0.2.0"));
        assert_eq!(look(&installed(&["0.9.0"]), None, "0.10.0"), old("0.9.0", "0.10.0"));
        assert_eq!(look(&installed(&["0.2.0"]), Some("0.3.0"), "0.2.0"), old("0.2.0", "0.3.0"));
        // The skills can be newer than the app.
        assert_eq!(look(&installed(&["0.3.0"]), Some("0.3.0"), "0.2.0"), latest("0.3.0"));
        assert_eq!(look(&installed(&["0.3.0", "0.1.0"]), None, "0.3.0"), old("0.1.0", "0.3.0"));
    }

    #[test]
    fn it_never_claims_more_than_it_knows() {
        let look = |list: &str| skills_in(plugins(list, None).path(), OURS);
        assert_eq!(skills_in(Path::new("/nowhere"), OURS), Skills::Missing);
        assert_eq!(look(r#"{ "plugins": {} }"#), Skills::Missing);
        assert_eq!(look(&installed(&[])), Skills::Missing);
        for broken in ["", "[]", "{", r#"{ "plugins": 3 }"#, &installed(&["unknown"])] {
            assert_eq!(look(broken), Skills::Unknown, "{broken}");
        }
    }

    #[test]
    fn only_a_plugin_for_all_projects_counts_as_installed() {
        let look = |scope: &str, settings: &str| {
            let folder = tempfile::tempdir().unwrap();
            fs::create_dir(folder.path().join("plugins")).unwrap();
            fs::write(folder.path().join("plugins/installed_plugins.json"), format!(r#"{{ "plugins": {{ "pigeon@pigeon": [{{ "scope": "{scope}" }}] }} }}"#)).unwrap();
            fs::write(folder.path().join("settings.json"), settings).unwrap();
            installed_in(folder.path())
        };
        let turned = |on: bool| format!(r#"{{ "enabledPlugins": {{ "pigeon@pigeon": {on} }} }}"#);
        assert_eq!(look("user", &turned(true)), Installed::On);
        assert_eq!(look("user", &turned(false)), Installed::TurnedOff);
        assert_eq!(look("user", "{ // broken"), Installed::On);
        assert_eq!(look("project", &turned(true)), Installed::No);
        assert_eq!(installed_in(Path::new("/nowhere")), Installed::No);
    }

    #[test]
    fn the_app_knows_the_version_of_its_own_skills() {
        assert!(version_of(OURS).is_some());
    }
}
