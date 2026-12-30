---
paths:
  - src-tauri/**
  - crates/**
  - src/bridge.ts
  - src/pigeon.ts
  - src/use-swipe.ts
---

# Backend, IPC & Agent Messaging Rules

These rules prevent regressions in Pigeon's Rust backend, Tauri IPC boundary, store durability, and frontend-backend synchronization. They complement `ARCHITECTURE.md`.

## 1. Tauri IPC & Type Contracts

- **Single Source of Truth for Types:** Every Rust struct or enum serialized across Tauri commands, events, or channels must derive `ts_rs::TS` and be exported into `src/types.gen.ts` (`crates/store`) or `src/app-types.gen.ts` (`src-tauri`). Never hand-duplicate Rust ↔ TypeScript IPC interfaces or hand-edit `*.gen.ts` files.
- **Drift Tests Required:** Keep `typescript_*_types_are_up_to_date` tests passing without `UPDATE_TYPES` in CI so any Rust-side shape change immediately fails tests until TypeScript types are regenerated.
- **Channels Over Global Events for Streams:** Use Tauri `Channel<T>` (not global `app.emit()`) for high-frequency or continuous streams (such as trackpad swipe gestures). Reserve `app.emit()` for low-frequency invalidations or discrete app signals.
- **Thin Command Handlers:** Keep `#[tauri::command]` functions thin adapters that delegate domain logic to pure Rust modules (`crates/store` or domain modules in `src-tauri/src/`). Keep `crates/store` free of Tauri dependencies.

## 2. Frontend Sync, Ordering & Cleanup

- **StrictMode-Safe Listener Teardown:** Every `Bridge.on*` subscription (Tauri `listen` or `Channel`) must return a synchronous, cancellation-safe `Unsubscribe` (`() => void`) function that cleans up even if unsubscribed before the registration promise resolves. Always clean up listeners in `useEffect` / `dispose()`.
- **Write Gating & Coalesced Reloads:** Async mutations (`send`, `undo`, `changeSettings`, etc.) must gate or serialize against incoming `changed` / `inbox()` reloads (`pendingWrites`, `enqueue`, coalescing tail loads) so stale reads never clobber optimistic state or trigger overlapping reload storms.
- **Monotonic Ordering for Async Queries:** Any repeatable async IPC query whose responses can race (e.g., `askMac()`) must track a monotonic request ID and ignore out-of-order responses.

## 3. Rust Concurrency, Durability & Safety

- **No Panics in Production Paths:** Never use `.unwrap()` or `.expect()` in production Rust code (`crates/store/src`, `crates/cli/src`, `src-tauri/src`). Propagate typed errors cleanly to the caller/frontend.
- **Never Block the Tauri Main Thread:** Commands performing OS/shell/network/filesystem work (e.g., `open_mac_settings`, updater installs, file I/O) must be `#[tauri::command(async)]` (or run off the UI thread).
- **Never Hold Locks Across `.await`:** Do not hold `std::sync::Mutex` or `tokio::sync::Mutex` guards across `.await` points. Extract owned payloads before async work, and restore state cleanly on failure when appropriate.
- **Atomic Persistence:** Any persisted JSON/state file (e.g., `looked-at.json`, `settings.json`) must be protected by a file lock and written atomically (`tempfile::NamedTempFile::new_in` + `sync_data()` + `persist()`).
- **Bounded Inputs & Pre-Lock Work:** Cap CLI stdin/file JSON reads to an explicit maximum byte limit (`MAX_QUESTION_BYTES`). Compute expensive digests (e.g., SHA-256 media hashing) outside `~/.pigeon/lock`.

## 4. Agent Protocol & Process Lifecycle

- **Versioned Log Events:** `log.jsonl` events carry `SCHEMA_VERSION` (`v: u32`, default `1`). Preserve backward compatibility for older events and reject unknown future schema versions cleanly as `InvalidData`/`Error::Broken`.
- **Event-Driven Waiting & Liveness:** Prefer OS event notification (`kqueue` / `notify`) with exact deadline timeouts over fixed sleep polling. Verify caller process/pipe liveness (`session.is_over()`, `stdout_is_closed()`) both while waiting and immediately before pickup (`State::Delivered`) to prevent orphaned waiters or lost answers.
- **Local POSIX Filesystem Assumption:** Documented in `ARCHITECTURE.md` — `~/.pigeon` relies on local POSIX `flock` semantics and is not supported on NFS/SMB/iCloud/Dropbox synced folders.
