#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod claude;
mod codex_hook;
mod command_link;
mod feedback;
mod frames;
mod looked;
mod mac;
mod notify;
mod skill_link;
mod swipe;
mod update;
mod watch;
mod zoom;

use feedback::Feedback;
use pigeon_store::{AnswerError, AnswerInput, Inbox, Settings, Store, Theme, Thread, Timestamp};
use tauri::menu::{Menu, MenuBuilder, MenuItem, Submenu, SubmenuBuilder};
use tauri::{App, AppHandle, Emitter, Manager, RunEvent, State, WindowEvent, Wry};

// All commands are async, so waiting for the store's lock never freezes the window.

#[tauri::command(async)]
fn inbox(store: State<Store>) -> Result<Inbox, String> {
    store.inbox(Timestamp::now()).map_err(|e| e.to_string())
}

#[tauri::command(async)]
fn answer(app: AppHandle, store: State<Store>, input: AnswerInput) -> Result<Thread, AnswerError> {
    let undo_seconds = store.settings().unwrap_or_default().undo_seconds;
    let thread = store.answer(input, Timestamp::now(), undo_seconds)?;
    watch::refresh(&app);
    Ok(thread)
}

#[tauri::command(async)]
fn undo(app: AppHandle, store: State<Store>, number: u32) -> Result<Thread, String> {
    let thread = store.undo(number, Timestamp::now()).map_err(|e| e.to_string())?;
    watch::refresh(&app);
    Ok(thread)
}

#[tauri::command(async)]
fn settings(app: AppHandle, store: State<Store>) -> Result<Settings, String> {
    let settings = store.settings().map_err(|e| e.to_string())?;
    // The page also asks after someone else has changed the file.
    apply_theme(&app, settings.theme);
    zoom::apply(&app, settings.zoom);
    Ok(settings)
}

#[tauri::command(async)]
fn save_settings(
    app: AppHandle,
    store: State<Store>,
    settings: Settings,
) -> Result<Settings, String> {
    let saved = zoom::save_from_page(&store, settings).map_err(|e| e.to_string())?;
    apply_theme(&app, saved.theme);
    update::wake(&app);
    Ok(saved)
}

/// The page follows by itself, it asks the window for light or dark.
fn apply_theme(app: &AppHandle, theme: Theme) {
    app.set_theme(match theme {
        Theme::System => None,
        Theme::Light => Some(tauri::Theme::Light),
        Theme::Dark => Some(tauri::Theme::Dark),
    });
}

fn menu(app: &App, view: &Submenu<Wry>) -> tauri::Result<Menu<Wry>> {
    let settings = MenuItem::with_id(app, "settings", "Settings…", true, Some("Cmd+,"))?;
    let pigeon = SubmenuBuilder::new(app, "Pigeon")
        .about(None)
        .separator()
        .item(&settings)
        .separator()
        .hide()
        .hide_others()
        .show_all()
        .separator()
        .quit()
        .build()?;
    // Without this menu, Cmd + C and the others do nothing in a text field.
    let edit = SubmenuBuilder::new(app, "Edit")
        .undo()
        .redo()
        .separator()
        .cut()
        .copy()
        .paste()
        .select_all()
        .build()?;
    let window = SubmenuBuilder::new(app, "Window")
        .minimize()
        .fullscreen()
        .close_window()
        .build()?;
    let help = SubmenuBuilder::new(app, "Help")
        .text("bug", "Report a Bug…")
        .text("idea", "Share an Idea…")
        .build()?;
    MenuBuilder::new(app).items(&[&pigeon, &edit, view, &window, &help]).build()
}

fn show(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.set_focus();
    }
}

fn setup(app: &mut App) -> Result<(), Box<dyn std::error::Error>> {
    let home = pigeon_store::default_home().ok_or("There is no home folder.")?;
    let store = Store::open(&home)?;
    // The page may show pictures from questions and nothing else on this Mac.
    app.asset_protocol_scope()
        .allow_directory(home.join("questions"), true)?;

    let settings = store.settings().unwrap_or_default();
    apply_theme(app.handle(), settings.theme);
    let (view, sizes) = zoom::menu(app)?;
    app.set_menu(menu(app, &view)?)?;
    zoom::keys();
    app.manage(sizes);
    app.on_menu_event(|app, event| {
        if zoom::chosen(app, event.id().as_ref()) {
            return;
        }
        let feedback = match event.id().as_ref() {
            "settings" => {
                show(app);
                let _ = app.emit("open-settings", ());
                return;
            }
            "bug" => Feedback::Bug,
            "idea" => Feedback::Idea,
            _ => return,
        };
        let _ = feedback::give_feedback(app.clone(), feedback);
    });

    app.manage(store);
    app.manage(looked::open(app)?);
    app.manage(watch::Jumped::default());
    app.manage(watch::Seen::default());
    app.manage(notify::Clicked::default());
    app.manage(update::Updates::default());
    notify::start(app.handle().clone());
    update::start(app.handle().clone());
    watch::start(app.handle().clone());
    swipe::start(app.handle().clone());
    if let Some(window) = app.get_webview_window("main") {
        frames::as_many_as_the_display(&window);
    }
    // Before it is seen, so that it doesn't jump.
    zoom::apply(app.handle(), settings.zoom);
    // It starts hidden, see tauri.conf.json. At login it stays that way until it is wanted.
    if !mac::opened_at_login() {
        show(app.handle());
    }
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            inbox,
            answer,
            undo,
            settings,
            save_settings,
            looked::looked,
            looked::save_looked,
            mac::mac,
            codex_hook::set_codex_ask,
            command_link::link_command,
            command_link::unlink_command,
            skill_link::link_skill,
            skill_link::unlink_skill,
            skill_link::show_skill_link,
            feedback::give_feedback,
            mac::open_at_login,
            mac::open_mac_settings,
            notify::clicked,
            update::update,
            update::look_for_update,
            update::restart_to_update
        ])
        .setup(setup)
        .on_window_event(|window, event| {
            // Closing only hides it: the icon has to go on counting.
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
            if let WindowEvent::Focused(true) = event {
                notify::clear();
                let _ = window.emit("in-front", ());
            }
        })
        .build(tauri::generate_context!())
        .expect("Pigeon could not start")
        .run(|app, event| match event {
            RunEvent::Reopen { .. } => show(app),
            RunEvent::Exit => {
                watch::take_number_off(app);
                update::reopen_in_front(app);
            }
            _ => {}
        });
}

#[cfg(test)]
mod tests {
    use ts_rs::{Config, TS};

    use crate::{claude, command_link, feedback, mac, skill_link, swipe, update};

    fn declare<T: TS>(config: &Config, out: &mut String) {
        if let Some(docs) = T::docs() {
            out.push_str(&docs);
        }
        out.push_str(&format!("export {}\n", T::decl(config)));
    }

    /// `UPDATE_TYPES=1 cargo test -p pigeon-app typescript_app_types_are_up_to_date` writes the file.
    #[test]
    fn typescript_app_types_are_up_to_date() {
        let config = Config::default();
        let mut wanted = "// Generated from src-tauri. Do not edit.\n".to_string();
        declare::<update::Progress>(&config, &mut wanted);
        declare::<update::Shown>(&config, &mut wanted);
        declare::<command_link::Command>(&config, &mut wanted);
        declare::<claude::Skills>(&config, &mut wanted);
        declare::<skill_link::Assistant>(&config, &mut wanted);
        declare::<skill_link::SkillLink>(&config, &mut wanted);
        declare::<mac::Ours>(&config, &mut wanted);
        declare::<mac::Mac>(&config, &mut wanted);
        declare::<mac::Page>(&config, &mut wanted);
        declare::<feedback::Feedback>(&config, &mut wanted);
        declare::<swipe::Swipe>(&config, &mut wanted);

        let file = concat!(env!("CARGO_MANIFEST_DIR"), "/../src/app-types.gen.ts");
        if std::env::var_os("UPDATE_TYPES").is_some() {
            std::fs::write(file, &wanted).unwrap();
        }
        let found = std::fs::read_to_string(file).unwrap();
        assert!(
            found == wanted,
            "src/app-types.gen.ts is out of date. Run: UPDATE_TYPES=1 cargo test -p pigeon-app typescript_app_types_are_up_to_date"
        );
    }
}
