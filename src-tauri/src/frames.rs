//! WebKit draws at most 60 frames a second in an app, also on a display that shows 120. A toast
//! flies up in 0.13 s, so half of its way is missing. The switch for that is WebKit's own and
//! not public. So it is only touched if everything about it is as expected. If not, it stays at 60.
use objc2::rc::Retained;
use objc2::runtime::{AnyClass, AnyObject, NSObject, NSObjectProtocol};
use objc2::{msg_send, sel};
use objc2_foundation::{NSArray, NSString};
use tauri::WebviewWindow;

const LIMIT: &str = "PreferPageRenderingUpdatesNear60FPSEnabled";

/// No test can start WebKit, so this at least notices when nobody calls it any more.
#[deny(dead_code)]
pub fn as_many_as_the_display(window: &WebviewWindow) {
    let _ = window.with_webview(|webview| {
        // SAFETY: Tauri hands over its living WKWebView, on the main thread. Both names are public.
        unsafe {
            let view: &AnyObject = &*webview.inner().cast();
            let configuration: Retained<AnyObject> = msg_send![view, configuration];
            let preferences: Retained<NSObject> = msg_send![&configuration, preferences];
            turn_off(&preferences, LIMIT);
        }
    });
}

/// False if this WebKit doesn't have it. Then nothing has changed.
fn turn_off(preferences: &NSObject, name: &str) -> bool {
    let Some(feature) = feature(preferences.class(), name) else { return false };
    if !preferences.respondsToSelector(sel!(_setEnabled:forFeature:)) {
        return false;
    }
    // SAFETY: it knows the method, and the feature comes from its own list.
    let _: () = unsafe { msg_send![preferences, _setEnabled: false, forFeature: &*feature] };
    true
}

fn feature(preferences: &AnyClass, name: &str) -> Option<Retained<NSObject>> {
    let known: bool = unsafe { msg_send![preferences, respondsToSelector: sel!(_features)] };
    if !known {
        return None;
    }
    // SAFETY: the class knows the method. What comes back is looked at before it counts as a list.
    let all: Option<Retained<NSObject>> = unsafe { msg_send![preferences, _features] };
    let all = all?.downcast::<NSArray>().ok()?;
    all.iter().filter_map(|feature| feature.downcast::<NSObject>().ok()).find(|feature| {
        feature.respondsToSelector(sel!(key)) && {
            // SAFETY: the same for the key and a text.
            let key: Option<Retained<NSObject>> = unsafe { msg_send![&**feature, key] };
            key.and_then(|key| key.downcast::<NSString>().ok()).is_some_and(|key| key.to_string() == name)
        }
    })
}

#[cfg(test)]
mod tests {
    use std::cell::Cell;

    use objc2::{AllocAnyThread, ClassType, DefinedClass, define_class};

    use super::*;

    // WebKit itself only starts on the main thread, where tests don't run. These look like its classes.
    define_class!(
        #[unsafe(super(NSObject))]
        struct Feature;
        impl Feature {
            #[unsafe(method_id(key))]
            fn key(&self) -> Retained<NSString> {
                // Not the constant: a typing mistake there would never be noticed.
                NSString::from_str("PreferPageRenderingUpdatesNear60FPSEnabled")
            }
        }
    );
    define_class!(
        #[unsafe(super(NSObject))]
        #[ivars = Cell<bool>]
        struct Preferences;
        impl Preferences {
            #[unsafe(method_id(_features))]
            fn features() -> Retained<NSArray<NSObject>> {
                let limit: Retained<Feature> = unsafe { msg_send![Feature::class(), new] };
                // The first one doesn't even have a key.
                NSArray::from_retained_slice(&[NSObject::new(), limit.into_super()])
            }
            #[unsafe(method(_setEnabled:forFeature:))]
            fn set(&self, on: bool, _: &NSObject) {
                self.ivars().set(on);
            }
        }
    );
    define_class!(
        #[unsafe(super(NSObject))]
        struct OnlyTheList;
        impl OnlyTheList {
            #[unsafe(method_id(_features))]
            fn features() -> Retained<NSArray<NSObject>> {
                unsafe { msg_send![Preferences::class(), _features] }
            }
        }
    );
    define_class!(
        #[unsafe(super(NSObject))]
        struct NotAList;
        impl NotAList {
            #[unsafe(method_id(_features))]
            fn features() -> Retained<NSObject> {
                NSObject::new()
            }
            #[unsafe(method(_setEnabled:forFeature:))]
            fn set(&self, _: bool, _: &NSObject) {}
        }
    );

    #[test]
    fn the_limit_goes_and_an_unknown_name_changes_nothing() {
        let preferences = Preferences::alloc().set_ivars(Cell::new(true));
        let preferences: Retained<Preferences> = unsafe { msg_send![super(preferences), init] };
        assert!(!turn_off(&preferences, "RenamedByApple"));
        assert!(preferences.ivars().get());
        assert!(turn_off(&preferences, LIMIT));
        assert!(!preferences.ivars().get());
    }

    #[test]
    fn a_webkit_that_looks_different_is_left_alone() {
        assert!(!turn_off(&NSObject::new(), LIMIT));
        let only: Retained<OnlyTheList> = unsafe { msg_send![OnlyTheList::class(), new] };
        assert!(!turn_off(&only, LIMIT));
        let other: Retained<NotAList> = unsafe { msg_send![NotAList::class(), new] };
        assert!(!turn_off(&other, LIMIT));
    }
}
