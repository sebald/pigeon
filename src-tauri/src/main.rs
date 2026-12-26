#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod watch;

use pigeon_store::{AnswerError, AnswerInput, Inbox, Settings, Store, Thread, Timestamp};
use tauri::menu::{CheckMenuItem, Menu, MenuBuilder, SubmenuBuilder};
use tauri::{App, AppHandle, Emitter, Manager, RunEvent, State, WindowEvent, Wry};

const UNDO_SECONDS: u32 = 10;

// All commands are async, so waiting for the store's lock never freezes the window.

#[tauri::command(async)]
fn inbox(store: State<Store>) -> Result<Inbox, String> {
    store.inbox(Timestamp::now()).map_err(|e| e.to_string())
}

#[tauri::command(async)]
fn answer(app: AppHandle, store: State<Store>, input: AnswerInput) -> Result<Thread, AnswerError> {
    let thread = store.answer(input, Timestamp::now(), UNDO_SECONDS)?;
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
fn set_sidebar(store: State<Store>, open: bool) -> Result<Settings, String> {
    store
        .change_settings(|settings| settings.sidebar_open = open)
        .map_err(|e| e.to_string())
}

struct LetterKeys(CheckMenuItem<Wry>);

#[tauri::command(async)]
fn toggle_letter_keys(app: AppHandle) -> Result<Settings, String> {
    let settings = app
        .state::<Store>()
        .change_settings(|settings| settings.letter_keys = !settings.letter_keys)
        .map_err(|e| e.to_string())?;
    let _ = app.state::<LetterKeys>().0.set_checked(settings.letter_keys);
    let _ = app.emit("settings-changed", ());
    Ok(settings)
}

fn menu(app: &App, letter_keys: &CheckMenuItem<Wry>) -> tauri::Result<Menu<Wry>> {
    let pigeon = SubmenuBuilder::new(app, "Pigeon")
        .about(None)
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
    let view = SubmenuBuilder::new(app, "View").item(letter_keys).build()?;
    let window = SubmenuBuilder::new(app, "Window")
        .minimize()
        .fullscreen()
        .close_window()
        .build()?;
    MenuBuilder::new(app).items(&[&pigeon, &edit, &view, &window]).build()
}

fn setup(app: &mut App) -> Result<(), Box<dyn std::error::Error>> {
    let home = pigeon_store::default_home().ok_or("There is no home folder.")?;
    let store = Store::open(&home)?;
    // The page may show pictures from mails and nothing else on this Mac.
    app.asset_protocol_scope()
        .allow_directory(home.join("mails"), true)?;

    let on = store.settings().unwrap_or_default().letter_keys;
    let letter_keys =
        CheckMenuItem::with_id(app, "letter-keys", "Letter Keys", true, on, None::<&str>)?;
    app.set_menu(menu(app, &letter_keys)?)?;
    app.on_menu_event(|app, event| {
        if event.id() == "letter-keys" {
            let _ = toggle_letter_keys(app.clone());
        }
    });

    app.manage(store);
    app.manage(LetterKeys(letter_keys));
    app.manage(watch::Jumped::default());
    watch::start(app.handle().clone());
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            inbox,
            answer,
            undo,
            settings,
            set_sidebar,
            toggle_letter_keys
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
            if let RunEvent::Reopen { .. } = event
                && let Some(window) = app.get_webview_window("main")
            {
                let _ = window.show();
                let _ = window.set_focus();
            }
        });
}
