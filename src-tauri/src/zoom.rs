//! View, Larger and Smaller: everything on the page gets larger or smaller, as in a browser
//! (WCAG 1.4.4). The window and its three buttons stay as they are. The size is one of the settings.

use pigeon_store::{Error, Settings, Store};
use tauri::menu::{MenuItem, Submenu, SubmenuBuilder};
use tauri::{App, AppHandle, Emitter, Manager, Wry};

/// Percent, the ones of a browser. The first and the last are the limits of the store.
const STEPS: [u32; 8] = [80, 90, 100, 110, 125, 150, 175, 200];

/// To grey them out at the ends.
pub struct Items {
    larger: MenuItem<Wry>,
    /// The same for ⌘ =, hidden. See `set_keys`.
    larger_too: MenuItem<Wry>,
    smaller: MenuItem<Wry>,
}

/// The menu "View". Its keys are only complete after `keys`, once the menu is in place.
pub fn menu(app: &App) -> tauri::Result<(Submenu<Wry>, Items)> {
    let larger = MenuItem::with_id(app, "larger", "Larger", true, None::<&str>)?;
    let larger_too = MenuItem::with_id(app, "larger", "Larger", true, Some("Cmd+="))?;
    let smaller = MenuItem::with_id(app, "smaller", "Smaller", true, Some("Cmd+-"))?;
    // No key: ⌘ 0 goes through the three lists.
    let actual = MenuItem::with_id(app, "actual-size", "Actual Size", true, None::<&str>)?;
    let view = SubmenuBuilder::new(app, "View")
        .item(&larger)
        .item(&larger_too)
        .item(&smaller)
        .separator()
        .item(&actual)
        .build()?;
    Ok((view, Items { larger, larger_too, smaller }))
}

/// ⌘ + is ⇧ = on a US keyboard and a key of its own on a German one, and ⌘ = has to work
/// as in other apps. A menu item has one key, so there are two "Larger", one of them hidden.
/// Tauri can't name the key "+", and leaves out what it doesn't know without a word.
#[cfg(target_os = "macos")]
pub fn keys() {
    use objc2::MainThreadMarker;
    use objc2_app_kit::NSApplication;
    use objc2_foundation::ns_string;

    let Some(main_thread) = MainThreadMarker::new() else { return };
    let menu = NSApplication::sharedApplication(main_thread).mainMenu();
    let view = menu.and_then(|menu| menu.itemWithTitle(ns_string!("View")));
    if let Some(view) = view.and_then(|item| item.submenu()) {
        set_keys(&view);
    }
}

#[cfg(not(target_os = "macos"))]
pub fn keys() {}

/// The first two items are the two "Larger".
#[cfg(target_os = "macos")]
fn set_keys(view: &objc2_app_kit::NSMenu) {
    use objc2_app_kit::NSEventModifierFlags;
    use objc2_foundation::ns_string;

    let (Some(shown), Some(hidden)) = (view.itemAtIndex(0), view.itemAtIndex(1)) else { return };
    shown.setKeyEquivalent(ns_string!("+"));
    shown.setKeyEquivalentModifierMask(NSEventModifierFlags::Command);
    hidden.setHidden(true);
    hidden.setAllowsKeyEquivalentWhenHidden(true);
}

/// The next step up or down. From a size between two steps the nearest one that way.
fn step(now: u32, larger: bool) -> u32 {
    let next = if larger {
        STEPS.into_iter().find(|&step| step > now)
    } else {
        STEPS.into_iter().rfind(|&step| step < now)
    };
    next.unwrap_or(now)
}

/// Shows the page in that size.
pub fn apply(app: &AppHandle, percent: u32) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.set_zoom(f64::from(percent) / 100.0);
    }
    if let Some(items) = app.try_state::<Items>() {
        let larger = percent < STEPS[STEPS.len() - 1];
        let _ = items.larger.set_enabled(larger);
        let _ = items.larger_too.set_enabled(larger);
        let _ = items.smaller.set_enabled(percent > STEPS[0]);
    }
}

/// What an item of the menu does to the size. None if it isn't one of these.
fn size_after(id: &str) -> Option<fn(u32) -> u32> {
    Some(match id {
        "larger" => |now| step(now, true),
        "smaller" => |now| step(now, false),
        "actual-size" => |_| 100,
        _ => return None,
    })
}

/// A click in the menu. False if it was another item.
pub fn chosen(app: &AppHandle, id: &str) -> bool {
    let Some(size) = size_after(id) else { return false };
    // If it can't be written down, nothing changes.
    let store = app.state::<Store>();
    if let Ok(saved) = store.change_settings(|now| now.zoom = size(now.zoom)) {
        apply(app, saved.zoom);
        // The page keeps room for the window's buttons by the size.
        let _ = app.emit("changed", ());
    }
    true
}

/// What the page sends is its own copy of all settings. The size is changed by the menu
/// only, and that copy can be from before.
pub fn save_from_page(store: &Store, mut settings: Settings) -> Result<Settings, Error> {
    store.change_settings(|now| {
        settings.zoom = now.zoom;
        *now = settings;
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn steps_like_a_browser_and_stops_at_the_ends() {
        let mut size = STEPS[0];
        let up: Vec<_> = std::iter::repeat_with(|| {
            size = step(size, true);
            size
        })
        .take(8)
        .collect();
        assert_eq!(up, [90, 100, 110, 125, 150, 175, 200, 200]);
        assert_eq!(step(200, false), 175);
        assert_eq!(step(80, false), 80);
        // Written into the file by hand.
        assert_eq!((step(120, true), step(120, false)), (125, 110));
    }

    #[test]
    fn each_item_does_what_it_says() {
        let after = |id| size_after(id).map(|size| size(150));
        assert_eq!((after("larger"), after("smaller"), after("actual-size")), (Some(175), Some(125), Some(100)));
        assert_eq!(after("settings"), None);
    }

    #[test]
    fn the_page_never_writes_back_an_old_size() {
        let home = tempfile::tempdir().unwrap();
        let store = Store::open(home.path()).unwrap();
        let stale = store.settings().unwrap();
        store.change_settings(|now| now.zoom = 150).unwrap();

        let saved = save_from_page(&store, Settings { sidebar_open: false, ..stale }).unwrap();
        assert_eq!((saved.zoom, saved.sidebar_open), (150, false));
        assert_eq!(store.settings().unwrap(), saved);
    }

    /// The real menu needs the main thread and a running app, this is only its two items.
    #[cfg(target_os = "macos")]
    #[test]
    fn larger_has_plus_and_a_hidden_twin_that_still_has_its_key() {
        use objc2::MainThreadMarker;
        use objc2_app_kit::{NSMenu, NSMenuItem};

        // SAFETY: a menu that is never shown, and only this thread knows it.
        let thread = unsafe { MainThreadMarker::new_unchecked() };
        let menu = NSMenu::new(thread);
        for _ in 0..2 {
            menu.addItem(&NSMenuItem::new(thread));
        }
        set_keys(&menu);
        let (shown, hidden) = (menu.itemAtIndex(0).unwrap(), menu.itemAtIndex(1).unwrap());
        assert_eq!(shown.keyEquivalent().to_string(), "+");
        assert!(!shown.isHidden());
        assert!(hidden.isHidden() && hidden.allowsKeyEquivalentWhenHidden());
    }
}
