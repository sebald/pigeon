//! What the two links for Claude sessions have in common (`command_link.rs`, `skill_link.rs`), and
//! what Claude Code itself has: if it has installed the skills, here is only read which version.
use std::ffi::OsString;
use std::fs::{self, File, OpenOptions};
use std::io::{Error, ErrorKind, Result};
use std::path::{Path, PathBuf};

use serde::Serialize;
use serde_json::Value;
use tauri::{AppHandle, Manager};

/// The skills that belong to this version of the app.
const OURS: &str = include_str!("../../plugin/.claude-plugin/plugin.json");

/// The skills, as Claude Code has them installed. `unknown`: its list is there, but it can't be read.
#[derive(Debug, PartialEq, Serialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "camelCase", tag = "state")]
pub enum Skills {
    Missing,
    Unknown,
    Latest { version: String },
    Old { version: String, next: String, id: String },
}

pub fn home() -> Option<PathBuf> {
    home_of(std::env::var_os("PIGEON_HOME"), std::env::var_os("PIGEON_USER_HOME"), std::env::var_os("HOME"))
}

/// A test build has a `PIGEON_HOME`. It must never change the command or the skill that the
/// user really works with by accident, so it needs a home folder that is given just as explicitly.
fn home_of(pigeon_home: Option<OsString>, given: Option<OsString>, home: Option<OsString>) -> Option<PathBuf> {
    match pigeon_home.filter(|folder| !folder.is_empty()) {
        Some(_) => given.map(PathBuf::from).filter(|folder| folder.is_absolute()),
        None => home.filter(|home| !home.is_empty()).map(PathBuf::from),
    }
}

pub const NO_HOME: &str = "There is no home folder. A copy that runs with PIGEON_HOME needs PIGEON_USER_HOME too";

/// A disk image, or the place where the Mac runs a fresh download. Both go away.
pub fn passing(inside: &Path) -> bool {
    inside.starts_with("/Volumes") || inside.components().any(|part| part.as_os_str() == "AppTranslocation")
}

/// The app's own folder. With `PIGEON_HOME` it is that one.
pub fn own_folder(app: &AppHandle) -> Option<PathBuf> {
    match std::env::var_os("PIGEON_HOME").filter(|home| !home.is_empty()) {
        Some(home) => Some(home.into()),
        None => app.path().app_data_dir().ok(),
    }
}

/// One at a time, for both links, also between two copies of the app. It ends when the file is dropped.
pub fn lock(note: &Path) -> Result<File> {
    let folder = note.parent().unwrap_or(Path::new("/"));
    fs::create_dir_all(folder)?;
    let file = OpenOptions::new().write(true).create(true).truncate(false).open(folder.join("links.lock"))?;
    file.lock()?;
    Ok(file)
}

/// The folders above it can be links to a disk that is away for a moment. Then "not found"
/// doesn't mean that Pigeon's link is gone.
pub fn reachable(link: &Path) -> Result<()> {
    reachable_ancestors(link, 2)
}

pub fn reachable_ancestors(link: &Path, depth: usize) -> Result<()> {
    for folder in link.ancestors().skip(1).take(depth) {
        match folder.symlink_metadata() {
            Err(error) if error.kind() == ErrorKind::NotFound => {}
            Ok(_) if folder.metadata().is_ok() => {}
            _ => return Err(Error::other(format!("{} can't be reached right now. Nothing was changed", folder.display()))),
        }
    }
    Ok(())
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

    #[test]
    fn a_test_build_never_gets_the_real_home_by_accident() {
        let home = |pigeon: Option<&str>, given: Option<&str>| home_of(pigeon.map(Into::into), given.map(Into::into), Some("/Users/me".into()));
        for (pigeon, given) in [(None, None), (Some(""), None), (None, Some("/try"))] {
            assert_eq!(home(pigeon, given), Some("/Users/me".into()));
        }
        for given in [None, Some(""), Some("try")] {
            assert_eq!(home(Some("/try/pigeon"), given), None);
        }
        assert_eq!(home(Some("/try/pigeon"), Some("/try/me")), Some("/try/me".into()));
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
