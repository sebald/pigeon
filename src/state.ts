import { sender } from "./text";
import type { AnswerError, AnswerInput, Inbox, Settings, Thread } from "./types.gen";

export const UNDO_MS = 10_000;
/** A click this soon after the open mail changed was meant for the old version. */
export const TOO_SOON_MS = 700;

export type View =
  | { kind: "mail" }
  /** Full size. `shot` is the position in fullSizeShots(mail), `from` is where the focus goes back to. */
  | { kind: "full"; shot: number; from: "mail" | "picture" }
  /** The second question before merging, publishing and so on. */
  | { kind: "confirm"; option: string };

/** The line at the top right: what was just sent, or something the user should know. */
export type Status =
  | { kind: "sent"; thread: Thread; position: number; option: string | null; note: string; text: string; until: number }
  | { kind: "info"; text: string; until: number };

export type State = {
  inbox: Inbox | null;
  settings: Settings;
  selected: number | null;
  view: View;
  /** What the user has typed, per mail. */
  notes: Record<number, string>;
  status: Status | null;
  /** When a mail changed while Pigeon was open. */
  changedAt: Record<number, number>;
  /** For screen readers. The count makes the same words count as new. */
  said: { text: string; count: number };
  /** Counts up when the question should get the focus. */
  focus: number;
};

export type Action =
  | { type: "loaded"; inbox: Inbox; now: number }
  | { type: "settings"; settings: Settings }
  | { type: "sidebar"; open: boolean }
  | { type: "select"; number: number }
  | { type: "step"; by: 1 | -1 }
  | { type: "write"; number: number; note: string }
  | { type: "show"; view: View }
  | { type: "answer"; option: string | null; now: number }
  | { type: "refused"; thread: Thread; position: number; option: string | null; note: string; error: AnswerError; now: number }
  | { type: "undo" }
  | { type: "tell"; text: string; now: number }
  | { type: "tick"; now: number };

export const MAIL: View = { kind: "mail" };

export function start(settings: Settings, selected: number | null = null): State {
  return {
    inbox: null,
    settings,
    selected,
    view: MAIL,
    notes: {},
    status: null,
    changedAt: {},
    said: { text: "", count: 0 },
    focus: 0,
  };
}

const all = (inbox: Inbox | null) => (inbox ? [...inbox.waiting, ...inbox.notPickedUp] : []);

export const openThread = (state: State): Thread | null =>
  all(state.inbox).find((t) => t.number === state.selected) ?? null;

export const isWaiting = (state: State, number: number) =>
  state.inbox?.waiting.some((t) => t.number === number) ?? false;

/** The answer as it would be sent now, or null if there is nothing to send. */
export function answerInput(state: State, option: string | null, now: number): AnswerInput | null {
  const thread = openThread(state);
  if (!thread || !isWaiting(state, thread.number)) return null;
  if (now - (state.changedAt[thread.number] ?? -Infinity) < TOO_SOON_MS) return null;
  const note = (state.notes[thread.number] ?? "").trim() || null;
  if (option === null && note === null) return null;
  return { number: thread.number, revision: thread.revision, option, note };
}

const say = (state: State, text: string): State => ({ ...state, said: { text, count: state.said.count + 1 } });

const at = <T>(list: T[], position: number): T | undefined => list[Math.min(position, list.length - 1)];

function without(record: Record<number, string>, number: number): Record<number, string> {
  const { [number]: _, ...rest } = record;
  return rest;
}

function putBack(inbox: Inbox | null, thread: Thread, position: number): Inbox | null {
  if (!inbox || inbox.waiting.some((t) => t.number === thread.number)) return inbox;
  return { ...inbox, waiting: inbox.waiting.toSpliced(position, 0, thread) };
}

function loaded(state: State, action: Extract<Action, { type: "loaded" }>): State {
  const { inbox, now } = action;
  const before = new Map(all(state.inbox).map((t) => [t.number, t]));
  let next: State = { ...state, inbox };

  const changed = inbox.waiting.filter((t) => t.revision > (before.get(t.number)?.revision ?? Infinity));
  if (changed.length > 0) {
    next.changedAt = { ...state.changedAt, ...Object.fromEntries(changed.map((t) => [t.number, now])) };
  }
  const open = changed.find((t) => t.number === state.selected);
  if (open) {
    // Back to the mail, so the change is seen before a click counts.
    next = say({ ...next, view: MAIL }, `This question changed. ${open.change ?? ""}`.trim());
  }

  const gone = state.selected !== null && !openThread(next) ? before.get(state.selected) : undefined;
  if (state.selected !== null && !openThread(next)) {
    const position = state.inbox?.waiting.findIndex((t) => t.number === state.selected) ?? -1;
    next = {
      ...next,
      view: MAIL,
      selected: at(inbox.waiting, Math.max(0, position))?.number ?? null,
    };
    if (gone) {
      const text =
        position < 0
          ? `${gone.mail.session} picked up your answer`
          : `${gone.mail.session} took its question back`;
      next = say({ ...next, status: { kind: "info", text, until: now + UNDO_MS }, focus: next.focus + 1 }, text);
    }
  }
  if (next.selected === null) next.selected = inbox.waiting[0]?.number ?? null;

  if (state.inbox) {
    const arrived = inbox.waiting.filter((t) => !before.has(t.number));
    if (arrived.length === 1) {
      const { mail } = arrived[0]!;
      next = say(next, `New question from ${sender(mail)}: ${mail.question}${mail.blocked ? " Blocked." : ""}`);
    } else if (arrived.length > 1) {
      next = say(next, `${arrived.length} new questions`);
    }
  }
  return next;
}

function whyRefused(error: AnswerError): string {
  switch (error.kind) {
    case "stale":
      return "Not sent, the question changed. Please look again";
    case "notWaiting":
      return "Not sent, this question isn't open any more";
    case "io":
      return `Not sent: ${error.message}`;
  }
}

export function reduce(state: State, action: Action): State {
  switch (action.type) {
    case "loaded":
      return loaded(state, action);

    case "settings":
      return { ...state, settings: action.settings };

    case "sidebar":
      return { ...state, settings: { ...state.settings, sidebarOpen: action.open } };

    case "select":
      return { ...state, selected: action.number, view: MAIL, focus: state.focus + 1 };

    case "step": {
      const list = all(state.inbox);
      const position = list.findIndex((t) => t.number === state.selected);
      const next = list[position + action.by];
      if (!next) return state;
      return { ...state, selected: next.number, view: MAIL, focus: state.focus + 1 };
    }

    case "write":
      return { ...state, notes: { ...state.notes, [action.number]: action.note } };

    case "show":
      return { ...state, view: action.view };

    case "answer": {
      const input = answerInput(state, action.option, action.now);
      const thread = openThread(state);
      if (!input || !thread || !state.inbox) return state;
      const position = state.inbox.waiting.indexOf(thread);
      const waiting = state.inbox.waiting.toSpliced(position, 1);
      const button = thread.mail.options.find((o) => o.id === action.option)?.button;
      const text = `Sent ${button ? `"${button}"` : "your answer"} to ${thread.mail.session}`;
      const next = at(waiting, position);
      return say(
        {
          ...state,
          inbox: { ...state.inbox, waiting },
          selected: next?.number ?? null,
          view: MAIL,
          notes: without(state.notes, thread.number),
          status: {
            kind: "sent",
            thread,
            position,
            option: action.option,
            note: input.note ?? "",
            text,
            until: action.now + UNDO_MS,
          },
          focus: state.focus + 1,
        },
        `${text}.${next ? "" : " Nobody is waiting."}`,
      );
    }

    case "refused": {
      const { thread } = action;
      const text = whyRefused(action.error);
      return say(
        {
          ...state,
          inbox: putBack(state.inbox, thread, action.position),
          selected: thread.number,
          view: MAIL,
          notes: { ...state.notes, [thread.number]: action.note },
          status: { kind: "info", text, until: action.now + UNDO_MS },
          focus: state.focus + 1,
        },
        text,
      );
    }

    case "undo": {
      if (state.status?.kind !== "sent") return state;
      const { thread, position, note } = state.status;
      return say(
        {
          ...state,
          inbox: putBack(state.inbox, thread, position),
          selected: thread.number,
          view: MAIL,
          notes: { ...state.notes, [thread.number]: note },
          status: null,
          focus: state.focus + 1,
        },
        "Undone",
      );
    }

    case "tell":
      return say({ ...state, status: { kind: "info", text: action.text, until: action.now + UNDO_MS } }, action.text);

    case "tick":
      return state.status && state.status.until <= action.now ? { ...state, status: null } : state;
  }
}
