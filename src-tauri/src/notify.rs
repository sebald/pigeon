//! Notifications in the Mac's own way. The official plugin uses an interface that Apple
//! has given up, can't tell whether they are allowed, and forgets a click that starts Pigeon.
use std::ptr::NonNull;
use std::sync::{Mutex, mpsc};
use std::time::Duration;

use block2::{Block, RcBlock};
use objc2::rc::Retained;
use objc2::runtime::{Bool, NSObject, NSObjectProtocol, ProtocolObject};
use objc2::{AllocAnyThread, DefinedClass, define_class, msg_send};
use objc2_foundation::{NSBundle, NSError, NSString};
use objc2_user_notifications::{
    UNAuthorizationOptions, UNAuthorizationStatus, UNMutableNotificationContent, UNNotification,
    UNNotificationPresentationOptions, UNNotificationRequest, UNNotificationResponse, UNNotificationSettings,
    UNUserNotificationCenter, UNUserNotificationCenterDelegate,
};
use pigeon_store::{State, Store, Thread, Timestamp};
use tauri::{AppHandle, Emitter, Manager};

/// The question whose notification was clicked, until the page asks for it.
#[derive(Default)]
pub struct Clicked(Mutex<Option<u32>>);

#[tauri::command]
pub fn clicked(clicked: tauri::State<Clicked>) -> Option<u32> {
    clicked.0.lock().unwrap_or_else(|broken| broken.into_inner()).take()
}

/// Only an app in its bundle has one. Without it, asking for it ends the process.
fn center() -> Option<Retained<UNUserNotificationCenter>> {
    let bundle = NSBundle::mainBundle();
    let app = bundle.bundlePath().to_string().ends_with(".app");
    (app && bundle.bundleIdentifier().is_some())
        .then(UNUserNotificationCenter::currentNotificationCenter)
}

/// Has to run before the app has finished starting, otherwise the click that started it is lost.
pub fn start(app: AppHandle) {
    let Some(center) = center() else { return };
    let listener = Listener::new(app);
    center.setDelegate(Some(ProtocolObject::from_ref(&*listener)));
    // The center doesn't keep it.
    std::mem::forget(listener);
}

/// The Mac asks for permission the first time and remembers the answer.
pub fn show(app: &AppHandle, thread: &Thread) {
    let Some(center) = center() else { return };
    let (app, thread) = (app.clone(), thread.clone());
    let decided = RcBlock::new(move |allowed: Bool, _: *mut NSError| {
        // The user may have taken a while, and have answered the question meanwhile.
        if allowed.as_bool() && still_waits(&app, &thread) {
            deliver(&thread);
        }
    });
    // Without "Badge" the Mac may take the number off the icon.
    let options = UNAuthorizationOptions::Alert | UNAuthorizationOptions::Badge;
    center.requestAuthorizationWithOptions_completionHandler(options, &decided);
}

/// The user said no, now or later in the Mac's settings.
pub fn blocked() -> bool {
    let Some(center) = center() else { return false };
    let (tell, told) = mpsc::channel();
    let answer = RcBlock::new(move |settings: NonNull<UNNotificationSettings>| {
        let status = unsafe { settings.as_ref() }.authorizationStatus();
        let _ = tell.send(status == UNAuthorizationStatus::Denied);
    });
    center.getNotificationSettingsWithCompletionHandler(&answer);
    told.recv_timeout(Duration::from_secs(2)).unwrap_or(false)
}

fn still_waits(app: &AppHandle, thread: &Thread) -> bool {
    let now = app.state::<Store>().thread(thread.number, Timestamp::now());
    now.is_ok_and(|now| now.state == State::Waiting && now.asked_at == thread.asked_at)
}

fn deliver(thread: &Thread) {
    let Some(center) = center() else { return };
    let content = UNMutableNotificationContent::new();
    content.setTitle(&NSString::from_str(&thread.question.session));
    content.setBody(&NSString::from_str(&thread.question.title));
    let number = NSString::from_str(&thread.number.to_string());
    let request = UNNotificationRequest::requestWithIdentifier_content_trigger(&number, &content, None);
    center.addNotificationRequest_withCompletionHandler(&request, None);
}

/// Once the user has seen the inbox, or nothing waits there, it has nothing to say any more.
pub fn clear() {
    if let Some(center) = center() {
        center.removeAllDeliveredNotifications();
    }
}

define_class!(
    #[unsafe(super(NSObject))]
    #[name = "PigeonNotificationListener"]
    #[ivars = AppHandle]
    struct Listener;

    unsafe impl NSObjectProtocol for Listener {}

    unsafe impl UNUserNotificationCenterDelegate for Listener {
        /// Otherwise nothing is shown while the window is closed but Pigeon is still the active app.
        #[unsafe(method(userNotificationCenter:willPresentNotification:withCompletionHandler:))]
        fn will_present(
            &self,
            _center: &UNUserNotificationCenter,
            _notification: &UNNotification,
            done: &Block<dyn Fn(UNNotificationPresentationOptions)>,
        ) {
            done.call((UNNotificationPresentationOptions::Banner | UNNotificationPresentationOptions::List,));
        }

        #[unsafe(method(userNotificationCenter:didReceiveNotificationResponse:withCompletionHandler:))]
        fn did_receive(
            &self,
            _center: &UNUserNotificationCenter,
            response: &UNNotificationResponse,
            done: &Block<dyn Fn()>,
        ) {
            let app = self.ivars();
            let number = response.notification().request().identifier().to_string();
            *app.state::<Clicked>().0.lock().unwrap_or_else(|broken| broken.into_inner()) = number.parse().ok();
            crate::show(app);
            let _ = app.emit("notification-clicked", ());
            done.call(());
        }
    }
);

impl Listener {
    fn new(app: AppHandle) -> Retained<Self> {
        let this = Self::alloc().set_ivars(app);
        unsafe { msg_send![super(this), init] }
    }
}
