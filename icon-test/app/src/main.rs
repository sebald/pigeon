// Throwaway test: does the Dock icon count and jump, also with the window closed?
use std::sync::atomic::{AtomicI64, Ordering};
use std::{fs, thread, time::Duration};
use tauri::{AppHandle, Emitter, Manager, RunEvent, UserAttentionType, WindowEvent};

static WAITING: AtomicI64 = AtomicI64::new(0);

fn change(app: &AppHandle, by: i64, blocked: bool) {
    let n = (WAITING.load(Ordering::SeqCst) + by).max(0);
    WAITING.store(n, Ordering::SeqCst);
    let Some(w) = app.get_webview_window("main") else { eprintln!("no window"); return };
    let badge = w.set_badge_count(if n > 0 { Some(n) } else { None });
    let jump = if blocked { Some(w.request_user_attention(Some(UserAttentionType::Informational))) } else { None };
    let _ = app.emit("waiting", n);
    println!("waiting={n} badge={badge:?} jump={jump:?} window_visible={:?}", w.is_visible());
}

#[tauri::command]
fn mail(app: AppHandle, blocked: bool, delay: u64) {
    thread::spawn(move || {
        thread::sleep(Duration::from_secs(delay));
        change(&app, 1, blocked);
    });
}

#[tauri::command]
fn answer(app: AppHandle) { change(&app, -1, false); }

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![mail, answer])
        .setup(|app| {
            // Test from outside: drop a file called mail, blocked, answer or close into this folder.
            if let Ok(dir) = std::env::var("PIGEON_TEST_DIR") {
                let app = app.handle().clone();
                thread::spawn(move || loop {
                    for name in ["mail", "blocked", "answer", "close"] {
                        if fs::remove_file(format!("{dir}/{name}")).is_ok() {
                            match name {
                                "mail" => change(&app, 1, false),
                                "blocked" => change(&app, 1, true),
                                "answer" => change(&app, -1, false),
                                _ => { let _ = app.get_webview_window("main").map(|w| w.close()); }
                            }
                        }
                    }
                    thread::sleep(Duration::from_millis(200));
                });
            }
            Ok(())
        })
        .on_window_event(|w, e| {
            if let WindowEvent::CloseRequested { api, .. } = e {
                api.prevent_close();
                let _ = w.hide();
                println!("window closed, app keeps running");
            }
        })
        .build(tauri::generate_context!())
        .expect("could not start")
        .run(|app, e| {
            if let RunEvent::Reopen { .. } = e {
                if let Some(w) = app.get_webview_window("main") { let _ = w.show(); let _ = w.set_focus(); }
            }
        });
}
