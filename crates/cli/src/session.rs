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
    /// Follows a session in the file of a question if a hook of the plugin waits for it.
    pub const HOOK: &str = " hook";

    /// The nearest process above this one that is Claude Code, Codex, or Antigravity. `None` if there is none.
    /// Then nobody can know when it ends, and it is better to wait on than to stop early.
    /// Codex or Antigravity can run commands below a process that outlives the chat. Then only
    /// `stdout_is_closed` tells that nobody reads any more.
    pub fn current() -> Option<Session> {
        let named = std::env::var(CLAUDE_PID).ok().and_then(|id| id.parse().ok());
        let mut id = std::os::unix::process::parent_id();
        // Nobody has that many programs inside each other.
        for _ in 0..32 {
            let Some(process) = look_up(id).filter(|_| id > 1) else {
                break;
            };
            if Some(id) == named || is_session_process(&process.name) {
                return Some(process.session);
            }
            id = process.parent;
        }
        // Whatever started this command has ended, but not the session.
        Some(look_up(named?)?.session)
    }

    /// Reads what [`Session`] looks like as text.
    pub fn from_text(text: &str) -> Option<Session> {
        let (id, started) = text.trim_end_matches(Session::HOOK).split_once(':')?;
        let (seconds, rest) = started.split_once('.')?;
        Some(Session { id: id.parse().ok()?, started: (seconds.parse().ok()?, rest.parse().ok()?) })
    }

    pub fn id(&self) -> u32 {
        self.id
    }

    /// Where its program lies.
    #[cfg(target_os = "macos")]
    pub fn program(&self) -> Option<std::path::PathBuf> {
        use std::os::unix::ffi::OsStringExt;
        let mut path = vec![0u8; libc::PROC_PIDPATHINFO_MAXSIZE as usize];
        // SAFETY: `path` is valid for the length given with it, and outlives the call.
        let length = unsafe { libc::proc_pidpath(self.id as libc::c_int, path.as_mut_ptr().cast(), path.len() as u32) };
        path.truncate(usize::try_from(length).ok().filter(|length| *length > 0)?);
        Some(std::ffi::OsString::from_vec(path).into())
    }

    #[cfg(not(target_os = "macos"))]
    pub fn program(&self) -> Option<std::path::PathBuf> {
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

/// Whether stdout is a pipe or socket that nobody reads any more. Only these are asked: on
/// macOS `poll` also reports a problem for `/dev/null`, and a file has no reader.
pub fn stdout_is_closed() -> bool {
    // SAFETY: `libc::stat` is a plain C struct; all zeros is valid before `fstat` populates it.
    let mut stat: libc::stat = unsafe { std::mem::zeroed() };
    // SAFETY: `stat` is valid for the duration of the syscall.
    if unsafe { libc::fstat(libc::STDOUT_FILENO, &raw mut stat) } != 0 {
        return true;
    }
    let kind = stat.st_mode & libc::S_IFMT;
    if kind != libc::S_IFIFO && kind != libc::S_IFSOCK {
        return false;
    }
    let mut fd = libc::pollfd {
        fd: libc::STDOUT_FILENO,
        events: libc::POLLOUT,
        revents: 0,
    };
    // SAFETY: `fd` is a valid stack-allocated `pollfd` for 1 descriptor with 0 ms timeout.
    let ready = unsafe { libc::poll(&raw mut fd, 1, 0) };
    ready > 0 && (fd.revents & (libc::POLLERR | libc::POLLHUP | libc::POLLNVAL)) != 0
}

fn is_session_process(name: &str) -> bool {
    matches!(name, "claude" | "codex" | "agy")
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

#[cfg(target_os = "macos")]
fn process_args(id: u32) -> Option<Vec<String>> {
    let mut mib = [libc::CTL_KERN, libc::KERN_PROCARGS2, id as libc::c_int];
    let mut size: libc::size_t = 0;
    // SAFETY: `mib` has 3 valid elements; passing a null buffer queries the required byte length.
    if unsafe { libc::sysctl(mib.as_mut_ptr(), 3, std::ptr::null_mut(), &raw mut size, std::ptr::null_mut(), 0) } != 0
        || size < size_of::<libc::c_int>()
    {
        return None;
    }
    let mut buf = vec![0u8; size.saturating_add(1024)];
    let mut actual = buf.len();
    // SAFETY: `buf` is valid for `actual` bytes and outlives the syscall.
    if unsafe { libc::sysctl(mib.as_mut_ptr(), 3, buf.as_mut_ptr().cast(), &raw mut actual, std::ptr::null_mut(), 0) } != 0
        || actual < size_of::<libc::c_int>()
    {
        return None;
    }
    buf.truncate(actual);
    parse_procargs2(&buf)
}

#[cfg(not(target_os = "macos"))]
fn process_args(_: u32) -> Option<Vec<String>> {
    None
}

fn parse_procargs2(buf: &[u8]) -> Option<Vec<String>> {
    let argc_bytes: [u8; 4] = buf.get(..4)?.try_into().ok()?;
    let argc = i32::from_ne_bytes(argc_bytes);
    if argc < 0 {
        return None;
    }
    let argc = argc as usize;
    let mut i = 4;
    while i < buf.len() && buf[i] != 0 {
        i += 1;
    }
    while i < buf.len() && buf[i] == 0 {
        i += 1;
    }
    let mut args = Vec::with_capacity(argc.min(64));
    for _ in 0..argc {
        let start = i;
        while i < buf.len() && buf[i] != 0 {
            i += 1;
        }
        if i >= buf.len() {
            break;
        }
        args.push(String::from_utf8_lossy(&buf[start..i]).into_owned());
        i += 1;
    }
    Some(args)
}

/// Whether `agy` runs a single prompt for a script. `agy acp` is an editor with somebody in front of it.
pub fn antigravity_print() -> bool {
    let mut id = std::os::unix::process::parent_id();
    for _ in 0..32 {
        let Some(process) = look_up(id).filter(|_| id > 1) else { break };
        if process.name == "agy" {
            return process_args(id).is_none_or(|args| asks_to_print(&args));
        }
        id = process.parent;
    }
    false
}

/// Looks at every word, because nobody knows which options of a later `agy` take a value. In doubt it
/// is a script: a chat that isn't told to ask here asks in the chat, a script would wait for hours.
fn asks_to_print(args: &[String]) -> bool {
    args.iter().skip(1).take_while(|word| *word != "--").any(|word| {
        let option = word.split('=').next().unwrap_or(word);
        matches!(option, "-p" | "--p" | "-print" | "--print" | "-prompt" | "--prompt")
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_a_single_prompt_for_a_script_counts_as_print() {
        let print = |args: &[&str]| asks_to_print(&args.iter().map(ToString::to_string).collect::<Vec<_>>());
        for script in [
            &["agy", "-p", "check"][..],
            &["agy", "--print", "check"],
            &["agy", "-print", "check"],
            &["agy", "--prompt=check"],
            &["agy", "--project", "My App", "-p", "check"],
            &["agy", "--an-option-of-tomorrow", "value", "-p", "check"],
        ] {
            assert!(print(script), "{script:?}");
        }
        for chat in [
            &["agy"][..],
            &["agy", "acp"],
            &["agy", "server", "run"],
            &["agy", "--prompt-interactive", "start"],
            &["agy", "-i", "please fix -p"],
            &["agy", "--print-timeout", "5s"],
            &["agy", "--", "-p"],
        ] {
            assert!(!print(chat), "{chat:?}");
        }
    }

    #[test]
    fn parses_procargs2_layout_preserving_spaces_and_empty_args() {
        let mut buf = Vec::new();
        buf.extend_from_slice(&4i32.to_ne_bytes());
        buf.extend_from_slice(b"/Applications/Google Antigravity.app/agy\0\0\0");
        buf.extend_from_slice(b"/Applications/Google Antigravity.app/agy\0--project\0\0-p\0");
        buf.extend_from_slice(b"HOME=/Users/pip\0");
        assert_eq!(
            parse_procargs2(&buf),
            Some(vec![
                "/Applications/Google Antigravity.app/agy".to_string(),
                "--project".to_string(),
                String::new(),
                "-p".to_string(),
            ])
        );
    }

    #[cfg(target_os = "macos")]
    #[test]
    fn reads_current_process_args_via_sysctl() {
        let actual = process_args(std::process::id()).expect("KERN_PROCARGS2 for self");
        let expected: Vec<String> = std::env::args().collect();
        assert_eq!(actual, expected);
    }
}
