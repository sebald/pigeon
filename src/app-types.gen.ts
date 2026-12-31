// Generated from src-tauri. Do not edit.
/**
 * How far a new version is. `off`: this copy can't update itself. `quiet`: nothing to say.
 */
export type Progress = { "state": "off" } | { "state": "quiet" } | { "state": "looking" } | { "state": "latest" } | { "state": "ready", next: string, } | { "state": "failed", problem: string, };
export type Update = { version: string, } & ({ "state": "off" } | { "state": "quiet" } | { "state": "looking" } | { "state": "latest" } | { "state": "ready", next: string, } | { "state": "failed", problem: string, });
/**
 * The command `pigeon` for sessions. `linked`: it is the one inside the app. `missing`: nothing is there, or only a link of Pigeon's that leads nowhere since the app was moved. `other`: something else has that name, and what it is, only the user knows. `homeless`: the app lies where it won't stay, in its disk image or where the Mac runs a fresh download. `off`: this copy was built without it.
 */
export type Command = "off" | "homeless" | "missing" | "other" | "linked";
/**
 * The skills, as Claude Code has them installed. `unknown`: its list is there, but it can't be read.
 */
export type Skills = { "state": "missing" } | { "state": "unknown" } | { "state": "latest", version: string, } | { "state": "old", version: string, next: string, id: string, };
/**
 * Which assistant's skill or plugin link to manage.
 */
export type Assistant = "claude" | "codex" | "antigravity";
/**
 * Pigeon's own link in ~/.claude/skills, for those who don't have the plugin from Claude Code. `moved`: it leads to another copy of the app, mostly where it was before. `other`: something Pigeon didn't make has that name. `installed`: Claude Code has the plugin itself, no link is needed. `turnedOff`: it has it, but turned off, and then it would not load the link either. `homeless`: the app lies where it won't stay. `off`: this copy was built without the plugin, or runs with a `PIGEON_HOME` only, or Claude Code has its folder somewhere else (`CLAUDE_CONFIG_DIR`).
 */
export type SkillLink = "off" | "homeless" | "missing" | "moved" | "other" | "linked" | "installed" | "turnedOff";
/**
 * Which of the links Pigeon can take back, however they are now.
 */
export type Ours = { command: boolean, skill: boolean, codex: boolean, antigravity: boolean, };
/**
 * What only the Mac knows, because the user can change it there.
 */
export type Mac = { openAtLogin: boolean, 
/**
 * The user turned it off there, and only there it can be turned on again.
 */
loginBlocked: boolean, notificationsBlocked: boolean, command: Command, skills: Skills, skillLink: SkillLink, codexLink: SkillLink, codexAsk: boolean, antigravityLink: SkillLink, 
/**
 * Absolute path to Pigeon's store folder, for Antigravity sandbox rules.
 */
pigeonHome: string | null, ours: Ours, };
export type MacSettingsPage = "login" | "notifications";
/**
 * Each has its form in .github/ISSUE_TEMPLATE.
 */
export type Feedback = "bug" | "idea";
/**
 * `x`: px since the fingers touched, to the right is positive. `speed`: px per ms.
 */
export type Swipe = { "kind": "move", x: number, } | { "kind": "end", x: number, speed: number, };
