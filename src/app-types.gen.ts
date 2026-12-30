// Generated from src-tauri. Do not edit.
/**
 * What the page shows, exported to `src/app-types.gen.ts` via `ts-rs`.
 */
export type Progress = { "state": "off" } | { "state": "quiet" } | { "state": "looking" } | { "state": "latest" } | { "state": "ready", next: string, } | { "state": "failed", problem: string, };
export type Update = { version: string, } & ({ "state": "off" } | { "state": "quiet" } | { "state": "looking" } | { "state": "latest" } | { "state": "ready", next: string, } | { "state": "failed", problem: string, });
/**
 * Exported to `src/app-types.gen.ts` via `ts-rs`.
 */
export type Command = "off" | "homeless" | "missing" | "other" | "linked";
/**
 * Exported to `src/app-types.gen.ts` via `ts-rs`.
 */
export type Skills = { "state": "missing" } | { "state": "unknown" } | { "state": "latest", version: string, } | { "state": "old", version: string, next: string, id: string, };
/**
 * Exported to `src/app-types.gen.ts` via `ts-rs`.
 */
export type SkillLink = "off" | "homeless" | "missing" | "moved" | "other" | "linked" | "installed" | "turnedOff";
export type Ours = { command: boolean, skill: boolean, codex: boolean, };
/**
 * Exported to `src/app-types.gen.ts` via `ts-rs`.
 */
export type Mac = { openAtLogin: boolean, 
/**
 * The user turned it off there, and only there it can be turned on again.
 */
loginBlocked: boolean, notificationsBlocked: boolean, command: Command, skills: Skills, skillLink: SkillLink, codexLink: SkillLink, codexAsk: boolean, 
/**
 * Which of the two links Pigeon can take back.
 */
ours: Ours, };
export type MacSettingsPage = "login" | "notifications";
/**
 * Exported to `src/app-types.gen.ts` via `ts-rs`. Each has its form in .github/ISSUE_TEMPLATE.
 */
export type Feedback = "bug" | "idea";
/**
 * `x`: px since the fingers touched, to the right is positive.
 */
export type Swipe = { "kind": "move", x: number, } | { "kind": "end", x: number, speed: number, };
