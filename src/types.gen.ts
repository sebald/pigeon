// Generated from crates/store. Do not edit.
export type Media = { path: string; alt: string; kind: "image" | "video"; width: number; height: number };
export type Confirm = { title: string; text: string };
export type Option = { id: string; button: string; caption: string | null; media: Media | null; confirm: Confirm | null };
export type Recommend = { option: string; short: string; reason: string };
export type Mail = {
  session: string; project: string; work: string; question: string; context: string;
  options: Option[]; recommend: Recommend | null; blocked: boolean; visual: boolean; media: Media[];
  facts: [string, string][]; pullRequest: string | null; details: string | null;
};
export type Answer = { revision: number; option: string | null; note: string | null; at: string; deliverAt: string };
/** Earlier messages, newest first. */
export type Message = { from: "session" | "user"; at: string; text: string; media: Media[] };
export type State = "waiting" | "answered" | "delivered" | "done" | "withdrawn";
export type Thread = {
  number: number; revision: number; state: State; mail: Mail;
  /** When the current question was asked. Updates don't change it. */
  askedAt: string;
  /** What changed in the last update, if the user hasn't answered since. */
  change: string | null; answer: Answer | null; history: Message[];
  /** A `pigeon wait` is running for it. */
  listening: boolean;
};
/** `waiting` is sorted: blocked first, then came back, then longest waiting. */
export type Inbox = { waiting: Thread[]; notPickedUp: Thread[] };
export type Settings = { deleteAfterDays: number; letterKeys: boolean; sidebarOpen: boolean };
export type AnswerInput = { number: number; revision: number; option: string | null; note: string | null };
export type AnswerError = { kind: "stale" } | { kind: "notWaiting" } | { kind: "io"; message: string };
