//! Opens the form for a new issue on GitHub in the browser. Pigeon itself sends nothing.
use objc2_foundation::NSProcessInfo;
use tauri::AppHandle;

const NEW: &str = "https://github.com/sebald/pigeon/issues/new";

/// Exported to `src/app-types.gen.ts` via `ts-rs`. Each has its form in .github/ISSUE_TEMPLATE.
#[derive(Clone, Copy, serde::Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub enum Feedback {
    Bug,
    Idea,
}

/// Only the two versions are filled in, and the user sees them before anything is sent.
fn address(what: Feedback, version: &str, mac: &str) -> String {
    match what {
        Feedback::Bug => format!("{NEW}?template=bug.yml&version={version}&mac={mac}"),
        Feedback::Idea => format!("{NEW}?template=idea.yml&version={version}"),
    }
}

#[tauri::command(async)]
pub fn give_feedback(app: AppHandle, what: Feedback) -> Result<(), String> {
    let mac = NSProcessInfo::processInfo().operatingSystemVersion();
    let mac = format!("{}.{}.{}", mac.majorVersion, mac.minorVersion, mac.patchVersion);
    let address = address(what, &app.package_info().version.to_string(), &mac);
    std::process::Command::new("/usr/bin/open").arg(address).status().map_err(|error| error.to_string())?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    /// GitHub ignores a name that isn't in the form, without a word.
    #[test]
    fn what_is_filled_in_has_a_field_in_the_form() {
        for (what, form) in [
            (Feedback::Bug, include_str!("../../.github/ISSUE_TEMPLATE/bug.yml")),
            (Feedback::Idea, include_str!("../../.github/ISSUE_TEMPLATE/idea.yml")),
        ] {
            let address = address(what, "0.1.2", "27.2.1");
            let (_, query) = address.split_once('?').unwrap();
            for name in query.split('&').skip(1).map(|pair| pair.split_once('=').unwrap().0) {
                assert!(form.contains(&format!("id: {name}\n")), "{name}");
            }
        }
    }
}
