//! What only the Mac knows and the user can change in its own settings: whether Pigeon opens
//! at login, and whether it may send notifications. So it is asked every time, never stored.
//!
//! Not with the autostart plugin: that writes a file and only looks whether the file is there,
//! so it can't tell that the user turned it off.
use objc2::msg_send;
use objc2::rc::Retained;
use objc2_foundation::{NSAppleEventDescriptor, NSAppleEventManager, NSError};
use objc2_service_management::{SMAppService, SMAppServiceStatus};
use serde::Serialize;
use tauri::AppHandle;

use crate::{claude, command_link, notify, skill_link};

/// What only the Mac knows, because the user can change it there.
#[derive(Serialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(rename_all = "camelCase")]
pub struct Mac {
    open_at_login: bool,
    /// The user turned it off there, and only there it can be turned on again.
    login_blocked: bool,
    notifications_blocked: bool,
    command: command_link::Command,
    skills: claude::Skills,
    skill_link: skill_link::SkillLink,
    codex_link: skill_link::SkillLink,
    codex_ask: bool,
    antigravity_link: skill_link::SkillLink,
    /// Absolute path to Pigeon's store folder, for Antigravity sandbox rules.
    pigeon_home: Option<String>,
    ours: Ours,
}

/// Which of the links Pigeon can take back, however they are now.
#[derive(Serialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
pub struct Ours {
    command: bool,
    skill: bool,
    codex: bool,
    antigravity: bool,
}

#[tauri::command(async)]
pub fn mac(app: AppHandle) -> Mac {
    let login = unsafe { SMAppService::mainAppService().status() };
    let (command, command_ours) = command_link::state(&app);
    let (skill_link, skill_ours) = skill_link::state(&app);
    let (codex_link, codex) = skill_link::codex_state(&app);
    let (antigravity_link, antigravity) = skill_link::antigravity_state(&app);
    let pigeon_home = claude::home()
        .and_then(|_| pigeon_store::default_home())
        .and_then(|path| std::path::absolute(path).ok())
        .map(|path| path.to_string_lossy().into_owned());
    Mac {
        open_at_login: login == SMAppServiceStatus::Enabled,
        login_blocked: login == SMAppServiceStatus::RequiresApproval,
        notifications_blocked: notify::blocked(),
        command,
        skills: claude::skills(),
        skill_link,
        codex_link,
        codex_ask: crate::codex_hook::enabled(),
        antigravity_link,
        pigeon_home,
        ours: Ours { command: command_ours, skill: skill_ours, codex, antigravity },
    }
}

#[tauri::command(async)]
pub fn open_at_login(on: bool) -> Result<(), String> {
    let pigeon = unsafe { SMAppService::mainAppService() };
    let done = match (on, unsafe { pigeon.status() }) {
        (true, SMAppServiceStatus::Enabled) | (false, SMAppServiceStatus::NotRegistered) => Ok(()),
        (true, _) => unsafe { pigeon.registerAndReturnError() },
        (false, _) => unsafe { pigeon.unregisterAndReturnError() },
    };
    match unsafe { pigeon.status() } {
        // The page says that by itself.
        SMAppServiceStatus::RequiresApproval if on => Ok(()),
        _ => done.map_err(|error| words(&error)),
    }
}

fn words(error: &NSError) -> String {
    format!("Your Mac didn't allow that: {}", error.localizedDescription())
}

#[tauri::command(async)]
pub fn open_mac_settings(app: AppHandle, page: Page) -> Result<(), String> {
    match page {
        Page::Login => unsafe { SMAppService::openSystemSettingsLoginItems() },
        Page::Notifications => {
            let id = &app.config().identifier;
            let page = format!("x-apple.systempreferences:com.apple.Notifications-Settings.extension?id={id}");
            std::process::Command::new("/usr/bin/open").arg(page).status().map_err(|error| error.to_string())?;
        }
    }
    Ok(())
}

#[derive(serde::Deserialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[cfg_attr(test, ts(rename = "MacSettingsPage"))]
#[serde(rename_all = "camelCase")]
pub enum Page {
    Login,
    Notifications,
}

/// The Mac says so in the event that opens the app. Only there while the app starts.
pub fn opened_at_login() -> bool {
    let event = NSAppleEventManager::sharedAppleEventManager().currentAppleEvent();
    let why: Option<Retained<NSAppleEventDescriptor>> =
        event.and_then(|event| unsafe { msg_send![&*event, paramDescriptorForKeyword: code(b"prdt")] });
    why.is_some_and(|why| why.enumCodeValue() == code(b"lgit"))
}

/// Four letters, as Apple's events name things: keyAEPropData, keyAELaunchedAsLogInItem.
const fn code(letters: &[u8; 4]) -> u32 {
    u32::from_be_bytes(*letters)
}
