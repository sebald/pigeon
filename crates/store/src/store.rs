use std::cmp::Reverse;
use std::collections::HashMap;
use std::collections::hash_map::DefaultHasher;
use std::fs::{self, DirBuilder, File, OpenOptions, TryLockError};
use std::hash::{Hash, Hasher};
use std::io::{self, Read, Write};
use std::os::unix::fs::{DirBuilderExt, MetadataExt};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU32, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime};

use jiff::{SignedDuration, Timestamp};

use crate::error::Error;
use crate::log::{self, Event, What};
use crate::media;
use crate::thread::{apply, let_time_pass, replay_base};
use crate::types::{AnswerError, AnswerInput, Choice, Damaged, Inbox, Media, Question, Settings, State, Thread};

/// An answer the session takes within this time never shows up as "Not picked up yet".
const PICK_UP_GRACE: SignedDuration = SignedDuration::from_secs(5);

/// Files in a question's folder that are locked by a running `pigeon wait`, and
/// while an answer is handed over.
const LISTENING: &str = "listening";
const HANDOVER: &str = "handover";

/// Folders with one folder per number: what everybody sees, and what is on its way out.
const QUESTIONS: &str = "questions";
const DELETED: &str = "deleted";

/// When [`Store::delete_finished`] last ran.
const LAST_CLEANUP: &str = "last-cleanup";

/// After a longer break than this the clock has to prove itself first.
const CLOCK_JUMP: SignedDuration = SignedDuration::from_hours(24);

/// `PIGEON_HOME`, or `~/.pigeon`.
pub fn default_home() -> Option<PathBuf> {
    match std::env::var_os("PIGEON_HOME").filter(|home| !home.is_empty()) {
        Some(home) => Some(home.into()),
        None => Some(std::env::home_dir()?.join(".pigeon")),
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
struct FileStamp {
    len: u64,
    modified: Option<SystemTime>,
    ino: u64,
    ctime: (i64, i64),
}

impl FileStamp {
    fn of(meta: &fs::Metadata) -> Self {
        Self {
            len: meta.len(),
            modified: meta.modified().ok(),
            ino: meta.ino(),
            ctime: (meta.ctime(), meta.ctime_nsec()),
        }
    }
}

#[derive(Clone, Debug)]
struct CachedThread {
    stamp: FileStamp,
    thread: Thread,
}

#[derive(Clone, Debug)]
pub struct Store {
    home: PathBuf,
    cache: Arc<Mutex<HashMap<u32, CachedThread>>>,
    parses: Arc<AtomicU64>,
}

/// While this exists, the question counts as listened to. The system lets go of the
/// lock when the process ends, however it ends.
#[derive(Debug)]
pub struct Listening(#[allow(dead_code)] File);

/// Copies that have no name yet. What wasn't sent is removed.
struct Copies(Vec<PathBuf>);

impl Drop for Copies {
    fn drop(&mut self) {
        for copy in &self.0 {
            let _ = fs::remove_file(copy);
        }
    }
}

impl Store {
    pub fn open(home: impl AsRef<Path>) -> Result<Store, Error> {
        let home = std::path::absolute(home)?;
        // Questions can hold screenshots of anything, so other users stay out.
        DirBuilder::new()
            .recursive(true)
            .mode(0o700)
            .create(&home)?;
        fs::create_dir_all(home.join(QUESTIONS))?;
        Ok(Store {
            home,
            cache: Arc::new(Mutex::new(HashMap::new())),
            parses: Arc::new(AtomicU64::new(0)),
        })
    }

    /// Number of `log.jsonl` full disk parses performed by this `Store` handle (cache misses).
    pub fn parse_count(&self) -> u64 {
        self.parses.load(Ordering::Relaxed)
    }

    /// Absolute path to a question's `log.jsonl` file (for OS file watchers such as `kqueue`).
    pub fn log_path(&self, number: u32) -> PathBuf {
        self.log(number)
    }

    /// Sends a question from [`crate::check_question`] and returns its number. With
    /// `reply_to` it goes into that thread. A session that sends the same question
    /// again, because it never saw the number, gets the number it already has.
    pub fn ask(&self, mut question: Question, reply_to: Option<u32>, now: Timestamp) -> Result<u32, Error> {
        if let Some(number) = reply_to {
            let _copies = self.copy_pictures(number, &mut question, now)?;
            let _lock = self.lock()?;
            let before = self.load(number, now)?;
            if before.state.is_open() && same_question(&before.question, &question) {
                return Ok(number);
            }
            let before = self.load_to_change(number, now)?;
            // It would disappear into the history without any session having read it.
            if before.state == State::Delivered {
                return Err(Error::NotNow(format!(
                    "P{number} has an answer that nobody has read yet. Read it first: pigeon wait P{number}"
                )));
            }
            let revision = before.revision + 1;
            self.send(number, Some(before), question, revision, now, |question| {
                What::Asked { question, revision }
            })?;
            return Ok(number);
        }
        if let Some(number) = self.sent_before(&question, now)? {
            return Ok(number);
        }
        let number = self.new_number()?;
        let sent = self.copy_into(number, &mut question).and_then(|_copies| {
            let _lock = self.lock()?;
            // The first try may have finished meanwhile.
            if let Some(before) = self.sent_before(&question, now)? {
                return Ok(before);
            }
            self.send(number, None, question, 1, now, |question| What::Asked {
                question,
                revision: 1,
            })?;
            Ok(number)
        });
        if !matches!(sent, Ok(used) if used == number) {
            // The number stays used, but nobody ever saw this question.
            let _ = fs::remove_dir_all(self.folder(number));
        }
        sent
    }

    /// The same question from the same session (or matching caller token), if its answer wasn't picked up yet.
    /// Pre-filters raw logs by JSON-encoded needle to avoid parsing unrelated threads under the lock.
    fn sent_before(&self, question: &Question, now: Timestamp) -> Result<Option<u32>, Error> {
        let Some(key) = question.token.as_deref().or(question.session_id.as_deref()) else {
            return Ok(None);
        };
        let needle = serde_json::to_string(key).map_err(io::Error::from)?;
        for number in self.numbers()? {
            let Ok(raw) = fs::read(self.log(number)) else {
                continue;
            };
            if !contains_bytes(&raw, needle.as_bytes()) {
                continue;
            }
            if let Ok(thread) = self.load(number, now)
                && thread.state.is_open()
                && same_question(&thread.question, question)
            {
                return Ok(Some(thread.number));
            }
        }
        Ok(None)
    }

    pub fn update(
        &self,
        number: u32,
        mut question: Question,
        change: &str,
        now: Timestamp,
    ) -> Result<Thread, Error> {
        let change = needed(change, "Say in one sentence what changed.")?;
        let _copies = self.copy_pictures(number, &mut question, now)?;
        let _lock = self.lock()?;
        let before = self.load_to_change(number, now)?;
        let revision = before.revision + 1;
        self.send(number, Some(before), question, revision, now, |question| {
            What::Updated {
                question,
                revision,
                change,
            }
        })
    }

    pub fn withdraw(&self, number: u32, reason: &str, now: Timestamp) -> Result<Thread, Error> {
        let reason = needed(reason, "Say in one sentence why you withdraw it.")?;
        let _lock = self.lock()?;
        let before = self.load_to_change(number, now)?;
        self.record(before, What::Withdrawn { reason }, now)
    }

    /// The answer can be undone for `undo_seconds`, then it is delivered.
    pub fn answer(
        &self,
        input: AnswerInput,
        now: Timestamp,
        undo_seconds: u32,
    ) -> Result<Thread, AnswerError> {
        self.try_answer(input, now, undo_seconds)
            .map_err(|error| match error {
                Error::Stale(_) => AnswerError::Stale,
                Error::NotNow(_) => AnswerError::NotWaiting,
                other => AnswerError::Io {
                    message: other.to_string(),
                },
            })
    }

    fn try_answer(
        &self,
        input: AnswerInput,
        now: Timestamp,
        undo_seconds: u32,
    ) -> Result<Thread, Error> {
        let _lock = self.lock()?;
        let before = self.load_to_change(input.number, now)?;
        let note = input
            .note
            .as_deref()
            .map(|note| note.trim().to_string())
            .filter(|note| !note.is_empty());
        // An older version may have had other options, then "stale" is the better answer.
        if before.state == State::Waiting && before.revision == input.revision {
            fits(&before.question, &input, note.is_some())?;
        }
        let deliver_at = whole_milliseconds(now)
            .checked_add(SignedDuration::from_secs(undo_seconds.into()))
            .map_err(io::Error::other)?;
        let answered = What::Answered {
            revision: input.revision,
            option: input.option,
            options: input.options,
            parts: input.parts,
            note,
            deliver_at,
        };
        self.record(before, answered, now)
    }

    pub fn undo(&self, number: u32, now: Timestamp) -> Result<Thread, Error> {
        let _lock = self.lock()?;
        let before = self.load_to_change(number, now)?;
        self.record(before, What::Undone, now)
    }

    /// Hands a delivered answer to `hand_over` and marks it as picked up only if
    /// that worked. Until then nobody can undo it or hand it over a second time.
    /// Whoever reads it may be slow, so everything else goes on meanwhile.
    pub fn mark_picked_up(
        &self,
        number: u32,
        session_id: Option<String>,
        now: Timestamp,
        hand_over: impl FnOnce(&Thread) -> io::Result<()>,
    ) -> Result<Thread, Error> {
        let lock = self.lock()?;
        let before = self.load_to_change(number, now)?;
        let event = event(What::PickedUp { session_id }, now);
        let after = apply(number, Some(before.clone()), event.clone())?;
        // Can it be written down? If not, the same answer would go out again and again.
        OpenOptions::new().append(true).open(self.log(number))?;
        let handover = self.lock_file(number, HANDOVER)?;
        handover.lock()?;
        drop(lock);
        hand_over(&before)?;
        let _lock = self.lock()?;
        log::append(&self.log(number), &event)?;
        Ok(after)
    }

    pub fn thread(&self, number: u32, now: Timestamp) -> Result<Thread, Error> {
        self.load(number, now)
    }

    /// Deletes every finished question whose last event is as many days ago as the
    /// settings say. Whatever is in doubt stays. A problem with one question doesn't
    /// stop the others, the last one is returned.
    pub fn delete_finished(&self, now: Timestamp) -> Result<(), Error> {
        let mut problem = self.remove_deleted().err();
        if self.clock_is_steady(now)? {
            for number in self.numbers()? {
                if let Err(error) = self.delete_if_due(number, now) {
                    problem = Some(error);
                }
            }
            problem = self.remove_deleted().err().or(problem);
        }
        problem.map_or(Ok(()), Err)
    }

    /// Not if the clock jumped since the last time: it may be wrong, and what is
    /// deleted is gone. If it still says the same at the next run, it counts.
    fn clock_is_steady(&self, now: Timestamp) -> Result<bool, Error> {
        let _lock = self.lock()?;
        let last = fs::read_to_string(self.home.join(LAST_CLEANUP)).ok();
        let last = last.and_then(|text| text.trim().parse::<Timestamp>().ok());
        self.replace(LAST_CLEANUP, &now.to_string())?;
        Ok(last.is_some_and(|last| now.duration_since(last).abs() <= CLOCK_JUMP))
    }

    fn delete_if_due(&self, number: u32, now: Timestamp) -> Result<(), Error> {
        // First without the lock, so nobody waits while all the logs are read.
        if !self.is_due(number, now)? {
            return Ok(());
        }
        let _lock = self.lock()?;
        // A session may just have asked again, or the user changed the setting.
        if !self.is_due(number, now)? {
            return Ok(());
        }
        let deleted = self.home.join(DELETED);
        if !is_real_folder(&deleted) {
            // Fails if it is a link, then the question stays.
            fs::create_dir(&deleted)?;
        }
        // In one step, so there is never half a question.
        fs::rename(self.folder(number), deleted.join(number.to_string()))?;
        // Written to the disk before any of its files goes.
        File::open(&deleted)?.sync_all()?;
        Ok(())
    }

    fn is_due(&self, number: u32, now: Timestamp) -> Result<bool, Error> {
        let Some(days) = self.settings()?.delete_after_days else {
            return Ok(false);
        };
        // A link leads to something that isn't Pigeon's.
        if !is_real_folder(&self.home.join(QUESTIONS)) || !is_real_folder(&self.folder(number)) {
            return Ok(false);
        }
        // What can't be read, or is just being handed over, stays.
        let Ok(thread) = self.load_to_change(number, now) else {
            return Ok(false);
        };
        if thread.state.is_open() || thread.listening {
            return Ok(false);
        }
        // The latest, not the last line: the clock may have been set back in between.
        let events = log::read(&self.log(number))?;
        let last = events.iter().map(|event| event.at).max();
        let days = SignedDuration::from_hours(24 * i64::from(days));
        Ok(last.is_some_and(|last| now.duration_since(last) >= days))
    }

    /// Removes the files of deleted questions, also what a crash left over. The folder
    /// of the highest number stays, empty: it keeps the number used without `counter`.
    fn remove_deleted(&self) -> Result<(), Error> {
        let deleted = self.home.join(DELETED);
        if !is_real_folder(&deleted) {
            return Ok(());
        }
        let mut problem = None;
        let numbers = self.numbers_in(DELETED)?;
        for number in &numbers {
            let folder = deleted.join(number.to_string());
            if !is_real_folder(&folder) {
                continue;
            }
            let removed = if Some(number) == numbers.last() {
                remove_content(&folder)
            } else {
                fs::remove_dir_all(&folder)
            };
            problem = removed.err().or(problem);
        }
        problem.map_or(Ok(()), |error| Err(error.into()))
    }

    /// All threads by number. Leaves out what can't be read, [`Store::inbox`] names it.
    pub fn threads(&self, now: Timestamp) -> Result<Vec<Thread>, Error> {
        Ok(self.read_all(now)?.0)
    }

    fn read_all(&self, now: Timestamp) -> Result<(Vec<Thread>, Vec<Damaged>), Error> {
        let numbers = self.numbers()?;
        let (mut threads, mut damaged) = (Vec::new(), Vec::new());
        for &number in &numbers {
            match self.load(number, now) {
                Ok(thread) => threads.push(thread),
                // Never completely sent.
                Err(Error::NoSuchQuestion(_)) => {}
                Err(error) => damaged.push(Damaged {
                    number,
                    problem: error.to_string(),
                }),
            }
        }
        // Evict deleted threads so the cache never retains stale entries.
        let mut cache = self.cache.lock().unwrap_or_else(|broken| broken.into_inner());
        cache.retain(|number, _| numbers.binary_search(number).is_ok());
        Ok((threads, damaged))
    }

    pub fn inbox(&self, now: Timestamp) -> Result<Inbox, Error> {
        let (threads, damaged) = self.read_all(now)?;
        let (mut waiting, rest): (Vec<_>, Vec<_>) = threads
            .into_iter()
            .partition(|thread| thread.state == State::Waiting);
        waiting.sort_by_key(|thread| (thread.asked_at, thread.number));
        let (mut not_picked_up, mut answered): (Vec<_>, Vec<_>) = rest
            .into_iter()
            .partition(|thread| overdue_at(thread).is_some_and(|at| now >= at));
        not_picked_up.sort_by_key(overdue_at);
        answered.retain(|thread| thread.state != State::Withdrawn);
        answered.sort_by_key(|thread| Reverse(thread.answer.as_ref().map(|answer| answer.at)));
        Ok(Inbox {
            waiting,
            not_picked_up,
            answered,
            damaged,
        })
    }

    /// Changes whenever a file or a listening session changes. Cheap enough to
    /// ask for every second. It doesn't see time pass, see [`Store::next_change`].
    pub fn stamp(&self) -> Result<u64, Error> {
        let mut hasher = DefaultHasher::new();
        let mut add = |path: &Path| {
            let file = path.metadata().ok();
            file.map(|file| (file.len(), file.modified().ok()))
                .hash(&mut hasher);
        };
        add(&self.home.join("settings.json"));
        let numbers = self.numbers()?;
        for number in &numbers {
            add(&self.log(*number));
        }
        for number in numbers {
            (number, self.listening(number)).hash(&mut hasher);
        }
        Ok(hasher.finish())
    }

    /// When the inbox changes next just because time passes: an answer is
    /// delivered, or becomes "Not picked up yet".
    pub fn next_change(&self, now: Timestamp) -> Result<Option<Timestamp>, Error> {
        let threads = self.threads(now)?;
        Ok(next_change_iter(threads.iter(), now))
    }

    /// Same as [`Store::next_change`], computed directly from an already-loaded [`Inbox`] without re-reading disk.
    pub fn next_change_in(inbox: &Inbox, now: Timestamp) -> Option<Timestamp> {
        let all = inbox
            .waiting
            .iter()
            .chain(&inbox.not_picked_up)
            .chain(&inbox.answered);
        next_change_iter(all, now)
    }

    /// Is a `pigeon wait` running for this question?
    pub fn listening(&self, number: u32) -> bool {
        self.locked(number, LISTENING)
    }

    /// What the running `pigeon wait` said about who it waits for, see [`Store::listen`].
    pub fn listener(&self, number: u32) -> Option<String> {
        let who = fs::read_to_string(self.folder(number).join(LISTENING)).ok()?;
        (self.listening(number) && !who.is_empty()).then_some(who)
    }

    /// Marks the question as listened to until the result is dropped. `who` names the
    /// session it is for, so that session can find it again. May be empty.
    pub fn listen(&self, number: u32, who: &str, now: Timestamp) -> Result<Listening, Error> {
        self.load(number, now)?;
        let mut file = self.lock_file(number, LISTENING)?;
        // `listening` holds the lock for a moment to look at it, so one failure means nothing.
        for _ in 0..10 {
            match file.try_lock() {
                Ok(()) => {
                    file.set_len(0)?;
                    file.write_all(who.as_bytes())?;
                    return Ok(Listening(file));
                }
                Err(TryLockError::WouldBlock) => std::thread::sleep(Duration::from_millis(20)),
                Err(TryLockError::Error(error)) => return Err(error.into()),
            }
        }
        Err(Error::AlreadyListening(number))
    }

    pub fn settings(&self) -> Result<Settings, Error> {
        match fs::read(self.home.join("settings.json")) {
            Ok(content) => serde_json::from_slice(&content).map_err(|error| {
                Error::Broken(format!(
                    "settings.json can't be understood: {error}. Fix or delete it."
                ))
            }),
            Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(Settings::default()),
            Err(error) => Err(error.into()),
        }
    }

    pub fn change_settings(&self, change: impl FnOnce(&mut Settings)) -> Result<Settings, Error> {
        let _lock = self.lock()?;
        let mut settings = self.settings()?;
        change(&mut settings);
        let content = serde_json::to_string_pretty(&settings).map_err(io::Error::from)?;
        self.replace("settings.json", &content)?;
        Ok(settings)
    }

    /// Pigeon's own pictures for a question that is about to be sent. Without the
    /// lock, because a video from another disk takes long and answers can't wait for it.
    fn copy_pictures(&self, number: u32, question: &mut Question, now: Timestamp) -> Result<Copies, Error> {
        self.load(number, now)?;
        self.copy_into(number, question).or_else(|error| {
            // If the question was deleted meanwhile, that is what the session has to know.
            self.load(number, now)?;
            Err(error)
        })
    }

    fn copy_into(&self, number: u32, question: &mut Question) -> Result<Copies, Error> {
        static COUNT: AtomicU32 = AtomicU32::new(0);
        let folder = self.folder(number).join("media");
        // Never the question's own folder: it may just have been deleted.
        match fs::create_dir(&folder) {
            Err(error) if error.kind() != io::ErrorKind::AlreadyExists => return Err(error.into()),
            _ => {}
        }
        let mut copies = Copies(Vec::new());
        for media in all_media_mut(question) {
            inspect(&media.path)?;
            let count = COUNT.fetch_add(1, Ordering::Relaxed);
            let copy = folder.join(format!("new-{}-{count}", std::process::id()));
            copies.0.push(copy.clone());
            fs::copy(&media.path, &copy)?;
            media.sha256 = Some(media::sha256(&copy)?);
            media.path = copy.to_string_lossy().into_owned();
        }
        Ok(copies)
    }

    fn new_number(&self) -> Result<u32, Error> {
        let _lock = self.lock()?;
        let number = self.next_number()?;
        fs::create_dir(self.folder(number))?;
        Ok(number)
    }

    // Everything below that writes expects the caller to hold the lock.

    fn lock(&self) -> io::Result<File> {
        let file = OpenOptions::new()
            .write(true)
            .create(true)
            .truncate(false)
            .open(self.home.join("lock"))?;
        file.lock()?;
        Ok(file)
    }

    /// For everything that adds to the log. An answer that is just being read can't change.
    fn load_to_change(&self, number: u32, now: Timestamp) -> Result<Thread, Error> {
        let thread = self.load(number, now)?;
        if self.locked(number, HANDOVER) {
            return Err(Error::NotNow(format!(
                "The answer to P{number} is just being handed over. Try again when it is picked up."
            )));
        }
        Ok(thread)
    }

    fn lock_file(&self, number: u32, name: &str) -> io::Result<File> {
        OpenOptions::new()
            .write(true)
            .create(true)
            .truncate(false)
            .open(self.folder(number).join(name))
    }

    fn locked(&self, number: u32, name: &str) -> bool {
        File::open(self.folder(number).join(name))
            .is_ok_and(|file| matches!(file.try_lock_shared(), Err(TryLockError::WouldBlock)))
    }

    fn send(
        &self,
        number: u32,
        before: Option<Thread>,
        mut question: Question,
        revision: u32,
        now: Timestamp,
        what: impl FnOnce(Question) -> What,
    ) -> Result<Thread, Error> {
        let copies = name_copies(&mut question, revision)?;
        let event = event(what(question), now);
        let after = apply(number, before, event.clone())?;

        let folder = self.folder(number).join("media");
        fs::create_dir_all(&folder)?;
        for (source, name) in copies {
            fs::rename(source, folder.join(name))?;
        }
        log::append(&self.log(number), &event)?;
        Ok(self.complete(after))
    }

    fn record(&self, before: Thread, what: What, now: Timestamp) -> Result<Thread, Error> {
        let number = before.number;
        let event = event(what, now);
        let after = apply(number, Some(before), event.clone())?;
        log::append(&self.log(number), &event)?;
        Ok(after)
    }

    fn load(&self, number: u32, now: Timestamp) -> Result<Thread, Error> {
        let path = self.log(number);
        let meta = fs::metadata(&path).map_err(|error| match error.kind() {
            io::ErrorKind::NotFound | io::ErrorKind::NotADirectory => {
                self.cache
                    .lock()
                    .unwrap_or_else(|broken| broken.into_inner())
                    .remove(&number);
                Error::NoSuchQuestion(number)
            }
            _ => Error::Io(error),
        })?;
        let stamp = FileStamp::of(&meta);
        let cached = {
            let cache = self.cache.lock().unwrap_or_else(|broken| broken.into_inner());
            cache
                .get(&number)
                .filter(|entry| entry.stamp == stamp)
                .map(|entry| entry.thread.clone())
        };
        let mut thread = if let Some(thread) = cached {
            thread
        } else {
            let events = log::read(&path).map_err(|error| match error.kind() {
                io::ErrorKind::NotFound | io::ErrorKind::NotADirectory => Error::NoSuchQuestion(number),
                io::ErrorKind::InvalidData => {
                    Error::Broken(format!("The log of P{number} is damaged: {error}."))
                }
                _ => Error::Io(error),
            })?;
            self.parses.fetch_add(1, Ordering::Relaxed);
            let base = replay_base(number, events)?.ok_or(Error::NoSuchQuestion(number))?;
            let resolved = self.resolve_media(base);
            self.cache
                .lock()
                .unwrap_or_else(|broken| broken.into_inner())
                .insert(number, CachedThread { stamp, thread: resolved.clone() });
            resolved
        };
        let_time_pass(&mut thread, now);
        thread.listening = self.listening(number);
        Ok(thread)
    }

    /// Resolves log-relative media filenames into full paths under this question's folder.
    fn resolve_media(&self, mut thread: Thread) -> Thread {
        let folder = self.folder(thread.number).join("media");
        let in_history = thread.history.iter_mut().flat_map(|m| &mut m.media);
        let in_rounds = thread.rounds.iter_mut().flat_map(|round| all_media_mut(&mut round.question));
        for media in all_media_mut(&mut thread.question).chain(in_history).chain(in_rounds) {
            // Only the name counts, so a log can't point outside of its folder.
            let name = Path::new(&media.path).file_name().unwrap_or_default();
            media.path = folder.join(name).to_string_lossy().into_owned();
        }
        thread
    }

    /// Adds what the log doesn't say: full paths, and whether a session listens.
    fn complete(&self, thread: Thread) -> Thread {
        let mut thread = self.resolve_media(thread);
        thread.listening = self.listening(thread.number);
        thread
    }

    fn next_number(&self) -> Result<u32, Error> {
        let deleted = match self.numbers_in(DELETED) {
            Err(error) if error.kind() == io::ErrorKind::NotFound => Vec::new(),
            numbers => numbers?,
        };
        let highest = self.numbers()?.into_iter().chain(deleted).max().unwrap_or(0);
        let counter = match fs::read_to_string(self.home.join("counter")) {
            Ok(text) => text.trim().parse().map_err(|_| {
                Error::Broken(format!(
                    "Pigeon's file `counter` is damaged. Write the last used number into it, at least {highest}."
                ))
            })?,
            Err(error) if error.kind() == io::ErrorKind::NotFound => 0,
            Err(error) => return Err(error.into()),
        };
        let number = highest.max(counter).checked_add(1).ok_or_else(|| {
            Error::Broken("There are no numbers left. Look for a folder in `questions` that isn't Pigeon's.".to_string())
        })?;
        self.replace("counter", &number.to_string())?;
        Ok(number)
    }

    fn numbers(&self) -> io::Result<Vec<u32>> {
        self.numbers_in(QUESTIONS)
    }

    /// Sorted. Ignores everything that isn't named like a question folder.
    fn numbers_in(&self, folder: &str) -> io::Result<Vec<u32>> {
        let mut numbers = Vec::new();
        for entry in fs::read_dir(self.home.join(folder))? {
            let name = entry?.file_name();
            let number = name.to_str().and_then(|name| name.parse().ok());
            numbers.extend(number.filter(|number: &u32| *name == *number.to_string()));
        }
        numbers.sort_unstable();
        Ok(numbers)
    }

    /// Readers see the old or the new content, never half of it.
    fn replace(&self, name: &str, content: &str) -> io::Result<()> {
        let new = self.home.join(format!("{name}.new"));
        let mut file = File::create(&new)?;
        file.write_all(content.as_bytes())?;
        file.sync_data()?;
        fs::rename(new, self.home.join(name))
    }

    fn folder(&self, number: u32) -> PathBuf {
        self.home.join(QUESTIONS).join(number.to_string())
    }

    fn log(&self, number: u32) -> PathBuf {
        self.folder(number).join("log.jsonl")
    }
}

/// Sent by the same session (or with the same correlation token), word for word, with the same pictures.
fn same_question(sent: &Question, new: &Question) -> bool {
    let without_files = |question: &Question| {
        let mut question = question.clone();
        all_media_mut(&mut question).for_each(|media| {
            media.path.clear();
            media.sha256 = None;
        });
        question.cwd = None;
        question
    };
    let same_sender = (new.token.is_some() && sent.token == new.token)
        || (new.token.is_none() && new.session_id.is_some() && sent.session_id == new.session_id);
    same_sender
        && without_files(sent) == without_files(new)
        && sent.all_media().zip(new.all_media()).all(|(a, b)| same_media(a, b))
}

fn same_media(sent: &Media, new: &Media) -> bool {
    match (&sent.sha256, &new.sha256) {
        (Some(left), Some(right)) => left == right,
        (Some(left), None) => media::sha256(Path::new(&new.path)).is_ok_and(|right| left == &right),
        (None, _) => same_file(&sent.path, &new.path).unwrap_or(false),
    }
}

fn contains_bytes(haystack: &[u8], needle: &[u8]) -> bool {
    !needle.is_empty() && haystack.windows(needle.len()).any(|window| window == needle)
}

fn same_file(a: &str, b: &str) -> io::Result<bool> {
    let (mut a, mut b) = (File::open(a)?, File::open(b)?);
    if a.metadata()?.len() != b.metadata()?.len() {
        return Ok(false);
    }
    let (mut left, mut right) = (vec![0; 1 << 16], vec![0; 1 << 16]);
    loop {
        let read = a.read(&mut left)?;
        if read == 0 {
            return Ok(true);
        }
        b.read_exact(&mut right[..read])?;
        if left[..read] != right[..read] {
            return Ok(false);
        }
    }
}

/// A folder itself, not a link to one.
fn is_real_folder(path: &Path) -> bool {
    path.symlink_metadata().is_ok_and(|file| file.is_dir())
}

/// Of a link only the link goes, never what it leads to.
fn remove_content(folder: &Path) -> io::Result<()> {
    for entry in fs::read_dir(folder)? {
        let entry = entry?;
        if entry.file_type()?.is_dir() {
            fs::remove_dir_all(entry.path())?;
        } else {
            fs::remove_file(entry.path())?;
        }
    }
    Ok(())
}

fn event(what: What, now: Timestamp) -> Event {
    Event {
        v: log::SCHEMA_VERSION,
        at: whole_milliseconds(now),
        what,
    }
}

/// JavaScript dates have no more than milliseconds.
fn whole_milliseconds(at: Timestamp) -> Timestamp {
    Timestamp::from_millisecond(at.as_millisecond()).unwrap_or(at)
}

fn next_change_iter<'a>(
    threads: impl Iterator<Item = &'a Thread>,
    now: Timestamp,
) -> Option<Timestamp> {
    threads
        .filter_map(|thread| match thread.state {
            State::Answered => Some(thread.answer.as_ref()?.deliver_at),
            _ => overdue_at(thread),
        })
        .filter(|at| *at > now)
        .min()
}

fn overdue_at(thread: &Thread) -> Option<Timestamp> {
    let answer = thread.answer.as_ref()?;
    let delivered = thread.state == State::Delivered;
    delivered
        .then(|| answer.deliver_at.checked_add(PICK_UP_GRACE).ok())
        .flatten()
}

fn all_media_mut(question: &mut Question) -> impl Iterator<Item = &mut Media> {
    let of_options = question.options.iter_mut().filter_map(|o| o.media.as_mut());
    of_options.chain(&mut question.media)
}

/// Gives every copied picture its name in Pigeon's folder and returns what to move
/// where. The names never contain anything a session wrote.
fn name_copies(question: &mut Question, revision: u32) -> Result<Vec<(PathBuf, String)>, Error> {
    let of_options = question.options.iter_mut().filter_map(|option| {
        let id = option.id.clone();
        option.media.as_mut().map(|media| (id, media))
    });
    let loose = question.media.iter_mut().enumerate();
    let loose = loose.map(|(index, media)| ((index + 1).to_string(), media));
    let mut copies = Vec::new();
    for (label, media) in of_options.chain(loose) {
        let source = PathBuf::from(&media.path);
        let found = inspect(&media.path)?;
        media.path = format!("r{revision}-{label}.{}", found.extension);
        copies.push((source, media.path.clone()));
    }
    Ok(copies)
}

fn inspect(path: &str) -> Result<media::Found, Error> {
    media::inspect(Path::new(path))
        .map_err(|problem| Error::Question(vec![format!("\"{path}\" {problem}")]))
}

fn needed(text: &str, otherwise: &str) -> Result<String, Error> {
    match text.trim() {
        "" => Err(Error::NotNow(otherwise.to_string())),
        text => Ok(text.to_string()),
    }
}

fn invalid(text: &str) -> Error {
    Error::Broken(text.to_string())
}

/// Is this an answer to that question at all?
fn fits(question: &Question, input: &AnswerInput, has_note: bool) -> Result<(), Error> {
    let known = |options: &[Choice], id: &String| options.iter().any(|choice| &choice.id == id);
    let no_such = || Err(invalid("This question has no such option."));

    if input.parts.len() != question.parts.len() {
        return Err(invalid("An answer needs one answer for each part, no more and no less."));
    }
    for (part, answer) in question.parts.iter().zip(&input.parts) {
        match &answer.option {
            Some(id) if !known(&part.options, id) => return no_such(),
            None if answer.note.as_ref().is_none_or(|note| note.trim().is_empty()) => {
                return Err(invalid("Every part needs an option or a note."));
            }
            _ => {}
        }
    }
    if let Some(ids) = &input.options {
        if !question.several {
            return Err(invalid("Only one option can be chosen here."));
        }
        if ids.iter().any(|id| !known(&question.options, id)) {
            return no_such();
        }
    }
    match &input.option {
        Some(_) if question.several => Err(invalid("Several can be chosen here, send a list.")),
        Some(id) if !known(&question.options, id) => no_such(),
        Some(id) if id == "change" && !has_note => {
            Err(invalid("Say in the note what should change."))
        }
        None if input.options.is_none() && input.parts.is_empty() && !has_note => {
            Err(invalid("An answer needs an option or a note."))
        }
        _ => Ok(()),
    }
}
