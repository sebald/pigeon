// Generated from crates/store. Do not edit.
/**
 * In a [`Thread`], `path` is the absolute path of Pigeon's own copy.
 */
export type Media = { path: string, alt: string, kind: "image" | "video", width: number, height: number, };
export type Confirm = { title: string, text: string, };
export type Option = { id: string, button: string, 
/**
 * Under a picture.
 */
caption: string | null, 
/**
 * What it means to take this one. Only for options without a picture.
 */
explanation: string | null, 
/**
 * The answer itself, if one chooses between texts. Never together with a picture.
 */
text: string | null, media: Media | null, confirm: Confirm | null, };
export type Recommend = { 
/**
 * null if several can be chosen, then `options` has them.
 */
option: string | null, options: Array<string>, short: string, reason: string, };
/**
 * One of a few questions that belong together and are answered together.
 */
export type Part = { title: string, context: string | null, options: Array<Option>, recommend: Recommend, };
export type Question = { session: string, project: string, work: string, title: string, context: string, 
/**
 * A draft the user should read, like a reply that is to be sent.
 */
text: string | null, options: Array<Option>, 
/**
 * Any number of the options can be chosen, also none.
 */
several: boolean, recommend: Recommend | null, 
/**
 * Then the question itself has no options.
 */
parts: Array<Part>, blocked: boolean, visual: boolean, media: Array<Media>, facts: Array<[string, string]>, pullRequest: string | null, details: string | null, sessionId: string | null, };
/**
 * The answer to one of the parts: an option, or the user's own words.
 */
export type PartAnswer = { option: string | null, note: string | null, };
export type Answer = { revision: number, option: string | null, 
/**
 * Only if several could be chosen. Empty: none of them.
 */
options: Array<string> | null, 
/**
 * One for each part of the question.
 */
parts: Array<PartAnswer>, note: string | null, at: string, deliverAt: string, };
/**
 * Earlier messages, newest first.
 */
export type Message = { from: "session" | "user", at: string, text: string, media: Array<Media>, };
/**
 * An earlier question of the thread, as it stood when it was answered, with its own pictures.
 */
export type Round = { question: Question, askedAt: string, answer: Answer, };
export type State = "waiting" | "answered" | "delivered" | "done" | "withdrawn";
export type Thread = { number: number, revision: number, state: State, question: Question, 
/**
 * When the current question was asked. Updates don't change it.
 */
askedAt: string, 
/**
 * What changed in the last update, if the user hasn't answered since.
 */
change: string | null, answer: Answer | null, 
/**
 * In words, for the command.
 */
history: Array<Message>, 
/**
 * The same for the page, newest first.
 */
rounds: Array<Round>, 
/**
 * A `pigeon wait` is running for it.
 */
listening: boolean, 
/**
 * The last answer that was picked up went to the session that asked, not to another one.
 */
reachedAsker: boolean, };
/**
 * A question whose files can't be read. `problem` says why.
 */
export type Damaged = { number: number, problem: string, };
/**
 * `waiting` has the longest waiting first, by `asked_at`. The page puts it in the order the user wants.
 * `answered` has the newest answer first, also those that can still be taken back.
 */
export type Inbox = { waiting: Array<Thread>, notPickedUp: Array<Thread>, answered: Array<Thread>, damaged: Array<Damaged>, };
export type Theme = "system" | "light" | "dark";
export type AcceptWith = "commandReturn" | "return";
export type InboxOrder = "oldestFirst" | "blockedFirst";
export type TextsToChoose = "sideBySide" | "oneAtATime";
export type Settings = { theme: Theme, 
/**
 * What takes the recommendation. Merging and the like always ask again, with other keys.
 */
acceptWith: AcceptWith, letterKeys: boolean, undoSeconds: number, 
/**
 * null: never.
 */
deleteAfterDays: number | null, sidebarOpen: boolean, 
/**
 * The picture or icon left of each title in the list.
 */
listPictures: boolean, 
/**
 * Of the questions that wait.
 */
inboxOrder: InboxOrder, 
/**
 * In the empty inbox. false: it is simply there.
 */
pigeonPopsUp: boolean, 
/**
 * The recommended row in a list of options is tinted, not only labelled.
 */
recommendedStandsOut: boolean, 
/**
 * How the options are shown if they are texts.
 */
textsToChoose: TextsToChoose, 
/**
 * One when the first question comes into an empty inbox.
 */
notifications: boolean, 
/**
 * Looks for a new version by itself and loads it. It never restarts by itself.
 */
automaticUpdates: boolean, 
/**
 * Every session is told at its start to ask here, without `/pigeon`. Only the user turns it on.
 */
allSessionsAsk: boolean, 
/**
 * Every Antigravity session is told at its start to ask here. Only the user turns it on.
 */
antigravityAsk: boolean, 
/**
 * How large the page is shown, percent. The menu "View" of the app changes it.
 */
zoom: number, };
export type AnswerInput = { number: number, revision: number, option: string | null, options: Array<string> | null, parts: Array<PartAnswer>, note: string | null, };
export type AnswerError = { "kind": "stale" } | { "kind": "notWaiting" } | { "kind": "io", message: string, };
