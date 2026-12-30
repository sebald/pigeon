//! Two fingers sideways on the trackpad. The page only gets loose scroll
//! events, macOS also says when the fingers touch and when they lift. So the
//! list can follow them, and a short flick counts as well.

use std::collections::VecDeque;
use std::sync::Mutex;
use std::sync::atomic::{AtomicU64, Ordering};

use serde::Serialize;
use tauri::State;
use tauri::ipc::Channel;

/// px until it is clear whether the fingers go sideways or up and down.
const CLEAR: f64 = 6.0;
/// The speed at the end is taken from this many ms.
const RECENT: f64 = 80.0;

pub enum Fingers {
    Down,
    Move { dx: f64, dy: f64 },
    Up,
}

/// `x`: px since the fingers touched, to the right is positive.
#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[cfg_attr(test, derive(ts_rs::TS))]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum Swipe {
    Move { x: f64 },
    /// `speed` in px per ms.
    End { x: f64, speed: f64 },
}

#[derive(Default, PartialEq)]
enum Goes {
    #[default]
    Unclear,
    Sideways,
    Elsewhere,
}

#[derive(Default)]
pub struct Tracker {
    goes: Goes,
    x: f64,
    y: f64,
    recent: VecDeque<(f64, f64)>,
}

impl Tracker {
    /// `at` in ms.
    pub fn feed(&mut self, fingers: Fingers, at: f64) -> Option<Swipe> {
        match fingers {
            Fingers::Down => {
                *self = Self::default();
                None
            }
            Fingers::Move { dx, dy } => {
                self.x += dx;
                self.y += dy;
                self.recent.push_back((at, dx));
                self.forget(at);
                // Decided once per touch: scrolling that gets slanted later stays scrolling.
                if self.goes == Goes::Unclear && self.x.hypot(self.y) >= CLEAR {
                    self.goes = if self.x.abs() > self.y.abs() * 1.2 {
                        Goes::Sideways
                    } else {
                        Goes::Elsewhere
                    };
                }
                (self.goes == Goes::Sideways).then_some(Swipe::Move { x: self.x })
            }
            Fingers::Up => {
                self.forget(at);
                let way: f64 = self.recent.iter().map(|(_, dx)| dx).sum();
                let since = self.recent.front().map_or(at, |(first, _)| *first);
                let end = Swipe::End {
                    x: self.x,
                    // At least two frames, so that a single event isn't endlessly fast.
                    speed: way / (at - since).max(32.0),
                };
                let sideways = self.goes == Goes::Sideways;
                *self = Self::default();
                sideways.then_some(end)
            }
        }
    }

    fn forget(&mut self, at: f64) {
        while self.recent.front().is_some_and(|(then, _)| at - then > RECENT) {
            self.recent.pop_front();
        }
    }
}

/// Active frontend swipe channel, keyed by a monotonic id so stale unsubscribes never clear a newer channel.
#[derive(Default)]
pub struct Swipes(Mutex<Option<(u64, Channel<Swipe>)>>);

static NEXT_ID: AtomicU64 = AtomicU64::new(1);

#[tauri::command]
pub fn subscribe_swipe(swipes: State<Swipes>, channel: Channel<Swipe>) -> u64 {
    let id = NEXT_ID.fetch_add(1, Ordering::Relaxed);
    *swipes.0.lock().unwrap_or_else(|broken| broken.into_inner()) = Some((id, channel));
    id
}

#[tauri::command]
pub fn unsubscribe_swipe(swipes: State<Swipes>, id: u64) {
    let mut slot = swipes.0.lock().unwrap_or_else(|broken| broken.into_inner());
    if slot.as_ref().is_some_and(|(current, _)| *current == id) {
        *slot = None;
    }
}

/// Sends `swipe` over the active Tauri Channel. The scroll events themselves go on as always.
#[cfg(target_os = "macos")]
pub fn start(app: tauri::AppHandle) {
    use std::cell::RefCell;
    use std::ptr::NonNull;

    use block2::RcBlock;
    use objc2_app_kit::{NSEvent, NSEventMask, NSEventPhase};
    use tauri::Manager;

    let tracker = RefCell::new(Tracker::default());
    let watch = RcBlock::new(move |event: NonNull<NSEvent>| -> *mut NSEvent {
        // SAFETY: AppKit hands over a valid event for the time of this call.
        let seen = unsafe { event.as_ref() };
        let phase = seen.phase();
        // With "natural scrolling" the numbers follow the fingers, without it they go against them.
        let way = if seen.isDirectionInvertedFromDevice() { 1.0 } else { -1.0 };
        let at = seen.timestamp() * 1000.0;
        let moved = Fingers::Move {
            dx: seen.scrollingDeltaX() * way,
            dy: seen.scrollingDeltaY() * way,
        };
        let mut tracker = tracker.borrow_mut();
        // A mouse wheel and the glide after the fingers lifted have no phase.
        let swipe = if phase.contains(NSEventPhase::Began) {
            tracker.feed(Fingers::Down, at);
            tracker.feed(moved, at)
        } else if phase.contains(NSEventPhase::Changed) {
            tracker.feed(moved, at)
        } else if phase.intersects(NSEventPhase::Ended | NSEventPhase::Cancelled) {
            tracker.feed(Fingers::Up, at)
        } else {
            None
        };
        if let Some(swipe) = swipe {
            let swipes = app.state::<Swipes>();
            let channel = swipes
                .0
                .lock()
                .unwrap_or_else(|broken| broken.into_inner())
                .as_ref()
                .map(|(_, channel)| channel.clone());
            if let Some(channel) = channel {
                let _ = channel.send(swipe);
            }
        }
        event.as_ptr()
    });
    // SAFETY: the block returns the event it was given.
    let monitor = unsafe {
        NSEvent::addLocalMonitorForEventsMatchingMask_handler(NSEventMask::ScrollWheel, &watch)
    };
    // It belongs to the app for as long as that runs.
    std::mem::forget(monitor);
}

#[cfg(not(target_os = "macos"))]
pub fn start(_: tauri::AppHandle) {}

#[cfg(test)]
mod tests {
    use super::*;

    /// One touch with an event every 8 ms. Returns everything the page is told.
    fn touch(moves: &[(f64, f64)], rest: f64) -> Vec<Swipe> {
        let mut tracker = Tracker::default();
        let mut at = 1000.0;
        tracker.feed(Fingers::Down, at);
        let mut told = Vec::new();
        for &(dx, dy) in moves {
            at += 8.0;
            told.extend(tracker.feed(Fingers::Move { dx, dy }, at));
        }
        told.extend(tracker.feed(Fingers::Up, at + rest));
        told
    }

    fn speed(told: &[Swipe]) -> f64 {
        match told.last() {
            Some(Swipe::End { speed, .. }) => *speed,
            _ => panic!("no end: {told:?}"),
        }
    }

    #[test]
    fn follows_from_the_first_clear_movement_to_the_end() {
        let told = touch(&[(-4.0, 0.0), (-10.0, 1.0), (-10.0, 1.0)], 8.0);
        assert_eq!(told[..2], [Swipe::Move { x: -14.0 }, Swipe::Move { x: -24.0 }]);
        assert!(matches!(told[2], Swipe::End { x: -24.0, .. }));
    }

    #[test]
    fn a_short_flick_is_fast_and_resting_before_lifting_is_not() {
        let flick = [(6.0, 0.0), (14.0, 1.0), (18.0, 1.0)];
        assert!(speed(&touch(&flick, 8.0)) > 0.5);
        assert_eq!(speed(&touch(&flick, 200.0)), 0.0);
    }

    #[test]
    fn scrolling_stays_scrolling_even_if_it_gets_slanted() {
        let mut moves = vec![(1.0, 8.0); 5];
        moves.extend([(20.0, 2.0); 10]);
        assert_eq!(touch(&moves, 8.0), []);
        assert_eq!(touch(&[(1.0, 0.0), (1.0, 0.0)], 8.0), []);
    }
}
