#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod swipe;
mod watch;

use pigeon_store::{AnswerError, AnswerInput, Inbox, Settings, Store, Theme, Thread, Timestamp};
use tauri::menu::{Menu, MenuBuilder, MenuItem, SubmenuBuilder};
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
fn settings(store: State<Store>) -> Result<Settings, String> {
    store.settings().map_err(|e| e.to_string())
}

#[tauri::command(async)]
fn save_settings(
    app: AppHandle,
    store: State<Store>,
    settings: Settings,
) -> Result<Settings, String> {
    let saved = store
        .change_settings(|now| *now = settings)
        .map_err(|e| e.to_string())?;
    apply_theme(&app, saved.theme);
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

fn menu(app: &App) -> tauri::Result<Menu<Wry>> {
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
    MenuBuilder::new(app).items(&[&pigeon, &edit, &window]).build()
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

    apply_theme(app.handle(), store.settings().unwrap_or_default().theme);
    app.set_menu(menu(app)?)?;
    app.on_menu_event(|app, event| {
        if event.id() == "settings" {
            show(app);
            let _ = app.emit("open-settings", ());
        }
    });

    app.manage(store);
    app.manage(watch::Jumped::default());
    watch::start(app.handle().clone());
    swipe::start(app.handle().clone());
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            inbox,
            answer,
            undo,
            settings,
            save_settings
        ])
        .setup(setup)
        .on_window_event(|window, event| {
            // Closing only hides it: the icon has to go on counting.
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .build(tauri::generate_context!())
        .expect("Pigeon could not start")
        .run(|app, event| {
            if let RunEvent::Reopen { .. } = event {
                show(app);
            }
        });
}
