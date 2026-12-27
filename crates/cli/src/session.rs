//! Which running session a command belongs to. A `pigeon wait` outlives a session
//! that was killed, and would then take an answer that nobody reads.

use std::fmt;

/// They only run the command for somebody else.
const IN_BETWEEN: [&str; 11] = ["sh", "bash", "zsh", "dash", "fish", "timeout", "gtimeout", "env", "nohup", "nice", "caffeinate"];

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
    /// The first process above this one that isn't a shell. `None` if there is none any
    /// more, or if the system doesn't tell. Then nobody can know when it ends.
    pub fn current() -> Option<Session> {
        let mut id = std::os::unix::process::parent_id();
        // Nobody has that many shells inside each other.
        for _ in 0..32 {
            if id <= 1 {
                return None;
            }
            let process = look_up(id)?;
            if !IN_BETWEEN.contains(&process.name.trim_start_matches('-')) {
                return Some(process.session);
            }
            id = process.parent;
        }
        None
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
