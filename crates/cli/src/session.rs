//! Which running session a command belongs to. A `pigeon wait` outlives a session
//! that was killed, and would then take an answer that nobody reads.

use std::fmt;

/// Claude Code tells every command its own process here.
pub const CLAUDE_PID: &str = "CLAUDE_PID";

/// A process, and when it started, because numbers are used again.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Session {
    id: u32,
    started: (u64, u64),
}

impl fmt::Display for Session {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "{}:{}.{}", self.id, self.started.0, self.started.1)
    }
}

impl Session {
    /// The nearest process above this one that is Claude Code. `None` if there is none.
    /// Then nobody can know when it ends, and it is better to wait on than to stop early.
    pub fn current() -> Option<Session> {
        let named = std::env::var(CLAUDE_PID).ok().and_then(|id| id.parse().ok());
        let mut id = std::os::unix::process::parent_id();
        // Nobody has that many programs inside each other.
        for _ in 0..32 {
            let Some(process) = look_up(id).filter(|_| id > 1) else {
                break;
            };
            if Some(id) == named || process.name == "claude" {
                return Some(process.session);
            }
            id = process.parent;
        }
        // Whatever started this command has ended, but not the session.
        Some(look_up(named?)?.session)
    }

    /// Reads what [`Session`] looks like as text.
    pub fn from_text(text: &str) -> Option<Session> {
        let (id, started) = text.split_once(':')?;
        let (seconds, rest) = started.split_once('.')?;
        Some(Session { id: id.parse().ok()?, started: (seconds.parse().ok()?, rest.parse().ok()?) })
    }

    pub fn id(&self) -> u32 {
        self.id
    }

    pub fn is_over(&self) -> bool {
        look_up(self.id).is_none_or(|process| process.session != *self || process.is_zombie)
    }
}

struct Process {
    session: Session,
    parent: u32,
    name: String,
    is_zombie: bool,
}

#[cfg(target_os = "macos")]
fn look_up(id: u32) -> Option<Process> {
    let size = size_of::<libc::proc_bsdinfo>() as libc::c_int;
    // SAFETY: plain numbers, for which all zeros are a valid value.
    let mut info: libc::proc_bsdinfo = unsafe { std::mem::zeroed() };
    // SAFETY: the pointer and the size belong to `info`, which outlives the call.
    let filled = unsafe { libc::proc_pidinfo(id as libc::c_int, libc::PROC_PIDTBSDINFO, 0, (&raw mut info).cast(), size) };
    if filled != size {
        return None;
    }
    let name = info.pbi_comm.iter().take_while(|byte| **byte != 0).map(|byte| *byte as u8).collect();
    Some(Process {
        session: Session { id, started: (info.pbi_start_tvsec, info.pbi_start_tvusec) },
        parent: info.pbi_ppid,
        name: String::from_utf8(name).unwrap_or_default(),
        is_zombie: info.pbi_status == libc::SZOMB,
    })
}

#[cfg(not(target_os = "macos"))]
fn look_up(_: u32) -> Option<Process> {
    None
}

/// Detect the non-interactive CLI even when the hook runs through a shell.
pub fn codex_exec() -> bool {
    let mut id = std::os::unix::process::parent_id();
    for _ in 0..32 {
        let Some(process) = look_up(id).filter(|_| id > 1) else { break };
        if process.name == "codex" {
            let Ok(out) = std::process::Command::new("/bin/ps").args(["-p", &id.to_string(), "-o", "command="]).output() else { return true };
            return !out.status.success() || String::from_utf8_lossy(&out.stdout).split_whitespace().any(|word| matches!(word, "exec" | "e" | "review"));
        }
        id = process.parent;
    }
    false
}
