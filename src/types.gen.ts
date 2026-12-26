// Generated from crates/store. Do not edit.
/**
 * In a [`Thread`], `path` is the absolute path of Pigeon's own copy.
 */
export type Media = { path: string, alt: string, kind: "image" | "video", width: number, height: number, };
export type Confirm = { title: string, text: string, };
export type Option = { id: string, button: string, caption: string | null, media: Media | null, confirm: Confirm | null, };
export type Recommend = { option: string, short: string, reason: string, };
export type Question = { session: string, project: string, work: string, title: string, context: string, options: Array<Option>, recommend: Recommend | null, blocked: boolean, visual: boolean, media: Array<Media>, facts: Array<[string, string]>, pullRequest: string | null, details: string | null, };
export type Answer = { revision: number, option: string | null, note: string | null, at: string, deliverAt: string, };
/**
 * Earlier messages, newest first.
 */
export type Message = { from: "session" | "user", at: string, text: string, media: Array<Media>, };
export type State = "waiting" | "answered" | "delivered" | "done" | "withdrawn";
export type Thread = { number: number, revision: number, state: State, question: Question, 
/**
 * When the current question was asked. Updates don't change it.
 */
askedAt: string, 
/**
 * What changed in the last update, if the user hasn't answered since.
 */
change: string | null, answer: Answer | null, history: Array<Message>, 
/**
 * A `pigeon wait` is running for it.
 */
listening: boolean, };
/**
 * `waiting` is sorted: blocked first, then came back, then longest waiting.
 */
export type Inbox = { waiting: Array<Thread>, notPickedUp: Array<Thread>, };
export type Theme = "system" | "light" | "dark";
export type AcceptWith = "commandReturn" | "return";
export type Settings = { theme: Theme, 
/**
 * What takes the recommendation. Merging and the like always ask again, with other keys.
 */
acceptWith: AcceptWith, letterKeys: boolean, undoSeconds: number, 
/**
 * null: never.
 */
deleteAfterDays: number | null, sidebarOpen: boolean, };
export type AnswerInput = { number: number, revision: number, option: string | null, note: string | null, };
export type AnswerError = { "kind": "stale" } | { "kind": "notWaiting" } | { "kind": "io", message: string, };
