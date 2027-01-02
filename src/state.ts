import type { Mac, Update } from './bridge';
import {
  enough,
  follow,
  isNew,
  mark,
  prune,
  touch,
  type Looked,
  type Looking,
} from './looked';
import { inOrder } from './order';
import { MERGE_NOTE, offersMerge } from './pull-request';
import { partWords, sender } from './text';
import type {
  AnswerError,
  AnswerInput,
  Inbox,
  Media,
  Option,
  PartAnswer,
  Question,
  Settings,
  Thread,
} from './types.gen';

/** How long something stays that can't be undone. */
export const TELL_MS = 10_000;
/** How long it says that it was delivered. */
export const DELIVERED_MS = 2500;
/** An answer this soon after Pigeon itself changed what is open was meant for what was there before. */
export const TOO_SOON_MS = 700;

export type View =
  | { kind: 'question' }
  /** Full size. `shot` is the position in shots(question), `from` is where the focus goes back to, "opener": what had it. */
  | {
      kind: 'full';
      shot: number;
      from: Place | 'picture' | 'opener';
      /** The list with all answers is open. */ answers?: boolean;
    }
  /** The confirmation before merging, publishing and so on. */
  | {
      kind: 'confirm';
      option: string;
      mergeIfGreen?: boolean;
      refused?: { missing: string[]; count: number };
    }
  /** All keys on one sheet. */
  | { kind: 'keys' }
  | { kind: 'settings' }
  /** Asks before a restart that would lose something, see lostByRestart. */
  | { kind: 'restart' };

/** The list and the open question. One of them has the focus. */
export type Place = 'list' | 'question';

/** Which of the lists is shown: the inbox, what was answered, or what no session has picked up. */
export const FILTERS = ['waiting', 'answered', 'notPickedUp'] as const;
export type Filter = (typeof FILTERS)[number];

/** What the user has chosen but not sent yet, in a question with more than one choice. */
export type Draft = {
  previous?: { title: string; note: string }[];
  ticked: string[];
  parts: (PartAnswer | null)[];
  /** The part that can be answered right now. Behind the last one: all have an answer. */
  open: number;
};

/** Something worked, is simply good to know, or went wrong. */
export type Tone = 'good' | 'info' | 'problem';

/** At the bottom right: what was just sent, or something the user should know. `closed`: out of the way, but Cmd + Z still takes that answer back. */
export type Toast =
  | {
      id: number;
      kind: 'sent';
      thread: Thread;
      note: string;
      draft: Draft;
      picture: Media | null;
      text: string;
      until: number;
      closed?: true;
    }
  /** Can't be taken back any more. `to`: who took it, null until then. */
  | {
      id: number;
      kind: 'delivery';
      thread: Thread;
      picture: Media | null;
      text: string;
      until: number;
      to: 'asker' | 'other' | null;
    }
  | { id: number; kind: 'info'; tone: Tone; text: string; until: number };
export type Sent = Extract<Toast, { kind: 'sent' }>;

export type State = {
  inbox: Inbox | null;
  loadProblem: string | null;
  settings: Settings;
  /** Null until the app has told. */
  update: Update | null;
  /** Null until the Mac has told. */
  mac: Mac | null;
  /** Why "Open at login" didn't work. */
  loginProblem: string | null;
  /** Why the command couldn't be set up. */
  commandProblem: string | null;
  skillProblem: string | null;
  codexProblem: string | null;
  antigravityProblem: string | null;
  /** Why "Send questions to Pigeon automatically" couldn't be saved. */
  askProblem: string | null;
  /** What the user did last, since Pigeon was opened. Then it says what happens now, and "Try again" means the same. */
  turned: 'connected' | 'disconnected' | null;
  selected: number | null;
  filter: Filter;
  /** The question that was open before the user looked at an old one. The inbox comes back with it. */
  resume: number | null;
  view: View;
  /**
   * The user looks at the earlier answers of that question. Counts only for the question and revision it was
   * opened in, so nobody has to take it back when something changes. See `looksBack`.
   */
  earlier: {
    number: number;
    revision: number;
    /** Opened with the keyboard, so its button gets the focus back. */ byKey: boolean;
  } | null;
  /** What the user has typed, per question. */
  notes: Record<number, string>;
  drafts: Record<number, Draft>;
  /** The text one is reading, if they are shown one at a time. Without one: see `shownText`. */
  reading: Record<number, string>;
  /** Oldest first. */
  toasts: Toast[];
  /** When a question changed while Pigeon was open. */
  changedAt: Record<number, number>;
  /** The question that Pigeon opened by itself, because the one before went away or an answer came back. */
  brought: { number: number; at: number } | null;
  /** The question that came back into view under the pointer or the key that had just left its earlier answers. */
  cameBack: { number: number; at: number } | null;
  /** What the user has looked at, see looked.ts. */
  looked: Looked;
  looking: Looking | null;
  /** The questions behind Cmd + 1 to 9 while Cmd is held. What arrives meanwhile doesn't move them. */
  numbers: number[] | null;
  /** For screen readers. The count makes the same words count as new. */
  said: { text: string; count: number };
  /** Counts up when the open question, or its row in the list, should get the focus. */
  focus: { place: Place | 'part' | 'note' | 'earlier'; count: number };
};

export type Action =
  | { type: 'loadFailed'; problem: string; now: number }
  | { type: 'loaded'; inbox: Inbox; now: number }
  | { type: 'settings'; settings: Settings }
  | { type: 'update'; update: Update }
  /** Without a problem in it that one stays as it is. */
  | {
      type: 'mac';
      mac: Mac;
      loginProblem?: string | null;
      commandProblem?: string | null;
      skillProblem?: string | null;
      codexProblem?: string | null;
      antigravityProblem?: string | null;
      askProblem?: string | null;
    }
  | { type: 'turned'; to: State['turned'] }
  /** `late`: when it opened, if that was too long after the click to count as the user's own doing. */
  | { type: 'select'; number: number; place: Place; late?: number }
  | { type: 'step'; by: 1 | -1; place: Place }
  | { type: 'focus'; place: Place | 'note' }
  /** `place`: what gets the focus, if it would get lost. */
  | { type: 'filter'; to: Filter; place?: Place }
  | { type: 'toggle'; option: string }
  /** Answers the open part, null: with what is in the note field. */
  | { type: 'answerPart'; option: string | null }
  | { type: 'openPart'; part: number }
  | { type: 'undoPart' }
  | { type: 'write'; number: number; note: string }
  | { type: 'show'; view: View }
  /** To the earlier answers of the open question, and back. */
  | {
      type: 'lookBack';
      on: boolean;
      byKey?: boolean;
      /** Back with a button, not with Esc. */ pressedAt?: number;
    }
  | { type: 'hold'; on: boolean }
  /** The user did something with the open question. `writes`: a sentence may still go on that was meant for the one before. */
  | { type: 'touched'; now: number; writes?: boolean }
  /** The open question was in front for long enough. */
  | { type: 'seen' }
  | { type: 'answer'; option: string | null; now: number }
  | { type: 'read'; number: number; option: string }
  | {
      type: 'refused';
      thread: Thread;
      note: string;
      draft?: Draft;
      error: AnswerError;
      now: number;
    }
  | { type: 'undo'; number: number }
  | { type: 'tooLate'; number: number; now: number }
  | { type: 'closeToast'; id: number }
  | { type: 'tell'; tone: Tone; text: string; now: number }
  | { type: 'tick'; now: number };

export const FILTER_NAMES: Record<Filter, string> = {
  waiting: 'Inbox',
  answered: 'Answered',
  notPickedUp: 'Unclaimed',
};

/** For when the file can't be read. The same as in crates/store. */
export const SETTINGS: Settings = {
  theme: 'system',
  acceptWith: 'commandReturn',
  letterKeys: true,
  undoSeconds: 10,
  deleteAfterDays: 14,
  sidebarOpen: true,
  listPictures: true,
  inboxOrder: 'blockedFirst',
  pigeonPopsUp: true,
  recommendedStandsOut: false,
  textsToChoose: 'sideBySide',
  notifications: true,
  automaticUpdates: true,
  allSessionsAsk: false,
  antigravityAsk: false,
  zoom: 100,
};
export const QUESTION: View = { kind: 'question' };
/** This option needs a note that says what. */
export const CHANGE = 'change';

export function start(
  settings: Settings,
  selected: number | null = null,
  looked: Looked = {},
): State {
  return {
    inbox: null,
    loadProblem: null,
    settings,
    update: null,
    mac: null,
    loginProblem: null,
    commandProblem: null,
    skillProblem: null,
    codexProblem: null,
    antigravityProblem: null,
    askProblem: null,
    turned: null,
    selected,
    filter: 'waiting',
    resume: null,
    view: QUESTION,
    earlier: null,
    notes: {},
    drafts: {},
    reading: {},
    toasts: [],
    changedAt: {},
    brought: null,
    cameBack: null,
    looked,
    looking: null,
    numbers: null,
    said: { text: '', count: 0 },
    focus: { place: 'question', count: 0 },
  };
}

const all = (inbox: Inbox | null) =>
  inbox ? [...inbox.waiting, ...inbox.notPickedUp, ...inbox.answered] : [];

/** The list as it is shown, from top to bottom. */
export const rowsOf = (state: State): Thread[] =>
  state.inbox?.[state.filter] ?? [];

/** What the next press of Cmd + 0 shows. */
export const nextFilter = ({ filter }: State): Filter =>
  FILTERS[(FILTERS.indexOf(filter) + 1) % FILTERS.length]!;

/** What Cmd + 1 to 9 opens, as the list shows it. */
export const numbersOf = (state: State): number[] =>
  state.numbers ?? rowsOf(state).map(t => t.number);

export const openThread = (state: State): Thread | null =>
  all(state.inbox).find(t => t.number === state.selected) ?? null;

export const isWaiting = (state: State, number: number) =>
  state.inbox?.waiting.some(t => t.number === number) ?? false;

/** The earlier answers lie where the question was. */
export function looksBack(state: State): boolean {
  const { earlier } = state;
  const thread = openThread(state);
  return (
    thread !== null &&
    earlier?.number === thread.number &&
    earlier.revision === thread.revision
  );
}

/**
 * The open question, if it can be answered right now. Everything that answers asks here: keys, buttons, the
 * note field and full size. While one looks back there is none, so an old "A" never answers today's question.
 */
export function answerable(state: State): Thread | null {
  const thread = openThread(state);
  return thread && isWaiting(state, thread.number) && !looksBack(state)
    ? thread
    : null;
}

/** Marked in the list: it waits, and the user hasn't looked at it as it is now. */
export const isUnseen = (state: State, thread: Thread) =>
  state.filter === 'waiting' && isNew(state.looked, thread);

/** Nothing lies over the open question that has nothing to do with it. */
export const inFront = ({ view }: State) =>
  !['keys', 'settings', 'restart'].includes(view.kind);

const newDraft = ({ options, recommend, parts }: Question): Draft => ({
  ticked: options.filter(o => recommend?.options.includes(o.id)).map(o => o.id),
  parts: parts.map(() => null),
  open: 0,
});

export const draftOf = (state: State, thread: Thread): Draft =>
  state.drafts[thread.number] ?? newDraft(thread.question);

/** What can be chosen right now, and which one is recommended: in the question itself, or in its open part. */
export function choices(
  state: State,
  thread: Thread,
): { options: Option[]; recommended: string | null } {
  const { question } = thread;
  const part = question.parts[draftOf(state, thread).open];
  const { options, recommend } = part ?? question;
  return { options, recommended: recommend?.option ?? null };
}

/** Several answers go out together, and what is written goes along. It can't be sent alone. */
export const together = (state: State, thread: Thread) =>
  thread.question.several ||
  (thread.question.parts.length > 0 && !inPart(state, thread));

/** Whether the button that sends several answers is violet: only while exactly what is recommended would go out. None of them can be recommended too. */
export const sendRecommended: (question: Question, draft: Draft) => boolean = (
  { options, recommend, parts },
  draft,
) =>
  parts.length > 0
    ? parts.every((part, i) => draft.parts[i]?.option === part.recommend.option)
    : recommend !== null &&
      options.every(
        ({ id }) =>
          draft.ticked.includes(id) === recommend.options.includes(id),
      );

/** Something is written that would go out, not only spaces. Every answer takes it along: to a part, to the whole question, and through a confirmation. */
export const written = (state: State, { number }: Thread) =>
  (state.notes[number] ?? '').trim() !== '';

/** The one text that can be seen, if they are shown one at a time. It is the one that is meant, wherever the focus is. */
export function shownText(
  state: State,
  { number, question, answer }: Thread,
): string | null {
  if (state.settings.textsToChoose !== 'oneAtATime') return null;
  const texts = question.options
    .filter(option => option.text !== null)
    .map(option => option.id);
  return (
    [state.reading[number], answer?.option, question.recommend?.option].find(
      id => id && texts.includes(id),
    ) ??
    texts[0] ??
    null
  );
}

export const inPart = (state: State, thread: Thread) =>
  draftOf(state, thread).open < thread.question.parts.length;

/** The part whose answer Cmd + Z takes back, as long as nothing of that question is sent. */
export function lastPart(state: State): number | null {
  const thread = openThread(state);
  if (!thread || !isWaiting(state, thread.number)) return null;
  const { parts, open } = draftOf(state, thread);
  const before = parts.findLastIndex(
    (answer, i) => answer !== null && i < open,
  );
  const last =
    before >= 0 ? before : parts.findLastIndex(answer => answer !== null);
  return last >= 0 ? last : null;
}

/** A button has just led back from the earlier answers, and what lies there now would get the next press. */
export const justBack = ({ selected, cameBack }: State, now: number): boolean =>
  cameBack !== null &&
  cameBack.number === selected &&
  now - cameBack.at < TOO_SOON_MS;

/** Pigeon itself just changed what is open, or a button did that lies where an answer is now: the second click of two would take it. Not after the user's own answer, see covered() in departure.ts for that. */
export function tooSoon(state: State, now: number): boolean {
  const { selected, changedAt, brought } = state;
  if (selected === null) return false;
  if (justBack(state, now)) return true;
  const since = Math.max(
    changedAt[selected] ?? -Infinity,
    brought?.number === selected ? brought.at : -Infinity,
  );
  return now - since < TOO_SOON_MS;
}

/** The answer as it would be sent now, or null if there is nothing to send. */
export function answerInput(
  state: State,
  option: string | null,
  now: number,
): AnswerInput | null {
  const thread = answerable(state);
  if (!thread || tooSoon(state, now)) return null;
  const note = (state.notes[thread.number] ?? '').trim() || null;
  const { question } = thread;
  const input: AnswerInput = {
    number: thread.number,
    revision: thread.revision,
    option,
    options: null,
    parts: [],
    note,
  };
  const { ticked, parts } = draftOf(state, thread);
  if (question.several) return { ...input, option: null, options: ticked };
  if (question.parts.length > 0) {
    const given = parts.filter(answer => answer !== null);
    return given.length === question.parts.length
      ? { ...input, option: null, parts: given }
      : null;
  }
  // Under a text to check, words alone say what should change.
  if (option === null && question.options.some(o => o.id === CHANGE))
    input.option = CHANGE;
  if (note === null && (option === null || option === CHANGE)) return null;
  const { view } = state;
  if (view.kind === 'confirm' && view.mergeIfGreen && view.option === option) {
    const choice = question.options.find(o => o.id === option);
    if (choice && offersMerge(question, choice))
      input.note = note ? note + '\n' + MERGE_NOTE : MERGE_NOTE;
  }
  return input;
}

/** What is said and shown after sending. */
function sentText({ question }: Thread, input: AnswerInput): string {
  const button = question.options.find(o => o.id === input.option)?.button;
  const what = input.options
    ? input.options.length > 0
      ? `${input.options.length} of ${question.options.length}`
      : '“None of them”'
    : input.parts.length > 0
      ? `${input.parts.length} answers`
      : button
        ? `“${button}”`
        : 'your answer';
  return `Sent ${what}`;
}

/** What a restart would take away, in words. Answers that were sent go out all the same, their time is in the store. */
export function lostByRestart(state: State): string[] {
  const unsent = (state.inbox?.waiting ?? []).filter(thread => {
    const { ticked, parts } = draftOf(state, thread);
    return (
      state.notes[thread.number]?.trim() ||
      parts.some(part => part !== null) ||
      ticked.join() !== newDraft(thread.question).ticked.join()
    );
  });
  const lost: string[] = [];
  if (unsent.length === 1)
    lost.push(
      `What you wrote or chose for “${unsent[0]!.question.title}” isn't sent yet and will be lost.`,
    );
  if (unsent.length > 1)
    lost.push(
      `What you wrote or chose for ${unsent.length} questions isn't sent yet and will be lost.`,
    );
  if (lastSent(state))
    lost.push(
      "Your last answer goes out as usual, but you can't take it back any more.",
    );
  return lost;
}

/** The newest answer that can still be taken back. */
export const lastSent = (state: State): Sent | undefined =>
  state.toasts.findLast(toast => toast.kind === 'sent');

const say = (state: State, text: string): State => ({
  ...state,
  said: { text, count: state.said.count + 1 },
});

/** Shows it and says it. One message at a time, it never pushes away an undo. */
function inform(state: State, tone: Tone, text: string, now: number): State {
  const next = say(state, text);
  const toasts = state.toasts.filter(toast => toast.kind !== 'info');
  return {
    ...next,
    toasts: [
      ...toasts,
      { id: next.said.count, kind: 'info', tone, text, until: now + TELL_MS },
    ],
  };
}

const withoutAnswer = (toasts: Toast[], number: number) =>
  toasts.filter(
    toast => toast.kind === 'info' || toast.thread.number !== number,
  );

/** The toasts of answers that a session has taken say so. One that was closed stays closed. */
function delivered(
  state: State,
  { answered, notPickedUp }: Inbox,
  now: number,
): State {
  const records = new Map(
    [...answered, ...notPickedUp].map(t => [t.number, t]),
  );
  const news: string[] = [];
  const toasts = state.toasts.flatMap((toast): Toast[] => {
    if (toast.kind === 'info' || (toast.kind === 'delivery' && toast.to))
      return [toast];
    const by = records.get(toast.thread.number);
    // Drop a permanent receipt when the thread disappears or moves on to a newer revision.
    if (
      toast.kind === 'delivery' &&
      (!by || by.revision > toast.thread.revision)
    )
      return [];
    if (by?.revision !== toast.thread.revision || by.state !== 'done')
      return [toast];
    if (toast.kind === 'sent' && toast.closed) return [];
    const { id, thread, picture, text } = toast;
    news.push(
      by.reachedAsker
        ? `Delivered to ${thread.question.session}.`
        : 'Delivered.',
    );
    return [
      {
        id,
        kind: 'delivery',
        thread,
        picture,
        text,
        until: now + DELIVERED_MS,
        to: by.reachedAsker ? 'asker' : 'other',
      },
    ];
  });
  if (toasts.length === state.toasts.length && news.length === 0) return state;
  const next = { ...state, toasts };
  return news.length === 0
    ? next
    : say(
        next,
        news.length === 1 ? news[0]! : `${news.length} answers delivered.`,
      );
}

const focusOn = (
  state: State,
  place: State['focus']['place'],
): State['focus'] => ({ place, count: state.focus.count + 1 });

const at = <T>(list: T[], position: number): T | undefined =>
  list[Math.min(position, list.length - 1)];

function without<T>(
  record: Record<number, T>,
  number: number,
): Record<number, T> {
  const { [number]: _, ...rest } = record;
  return rest;
}

/** Opens a question again whose answer didn't go out. */
function putBack(
  state: State,
  thread: Thread,
  note: string,
  draft?: Draft,
): State {
  const { inbox } = state;
  const missing = inbox && !inbox.waiting.some(t => t.number === thread.number);
  const waiting = missing
    ? inOrder([...inbox.waiting, thread], state.settings.inboxOrder)
    : inbox?.waiting;
  return {
    ...state,
    inbox:
      inbox && waiting
        ? {
            ...inbox,
            waiting,
            answered: inbox.answered.filter(t => t.number !== thread.number),
          }
        : inbox,
    selected: thread.number,
    view: QUESTION,
    earlier: null,
    notes: { ...state.notes, [thread.number]: note },
    drafts: draft ? { ...state.drafts, [thread.number]: draft } : state.drafts,
    toasts: withoutAnswer(state.toasts, thread.number),
    focus: focusOn(state, 'question'),
  };
}

function loaded(
  state: State,
  action: Extract<Action, { type: 'loaded' }>,
): State {
  const { now } = action;
  const inbox = {
    ...action.inbox,
    waiting: inOrder(action.inbox.waiting, state.settings.inboxOrder),
  };
  const before = new Map(all(state.inbox).map(t => [t.number, t]));
  // One that was answered and is asked again counts as new.
  const waited = new Map(state.inbox?.waiting.map(t => [t.number, t]));
  const damaged = inbox.damaged.filter(
    d => !state.inbox?.damaged.some(known => known.number === d.number),
  );
  let next: State = {
    ...delivered(state, inbox, now),
    inbox,
    loadProblem: null,
  };

  const changed = inbox.waiting.filter(
    t => t.revision > (waited.get(t.number)?.revision ?? Infinity),
  );
  if (changed.length > 0) {
    // It may have other options now.
    next.drafts = { ...state.drafts };
    for (const { number, question } of changed) {
      const old = waited.get(number)!;
      const draft = draftOf(state, old);
      const previous = [...(draft.previous ?? [])];
      // Part order and prompts may have changed. Never send these words with a different part.
      for (const [i, part] of old.question.parts.entries()) {
        const note = draft.parts[i]?.note;
        if (note) previous.push({ title: part.title, note });
      }
      const current = old.question.parts[draft.open];
      if (current || question.parts.length) {
        const note = state.notes[number];
        if (note?.trim() && note !== draft.parts[draft.open]?.note) {
          previous.push({ title: current?.title ?? old.question.title, note });
        }
        next.notes = without(next.notes, number);
      }
      if (previous.length)
        next.drafts[number] = { ...newDraft(question), previous };
      else delete next.drafts[number];
    }
    next.changedAt = {
      ...state.changedAt,
      ...Object.fromEntries(changed.map(t => [t.number, now])),
    };
  }
  // Asked again after its answer: that chose one of the texts before.
  next.reading = Object.fromEntries(
    Object.entries(state.reading).filter(
      ([number]) =>
        waited.has(Number(number)) ||
        !inbox.waiting.some(t => t.number === Number(number)),
    ),
  );
  const open = changed.find(t => t.number === state.selected);
  if (open) {
    // Back to the question, so the change is seen before a click counts.
    next = say(
      { ...next, view: QUESTION },
      `This question changed. ${open.change ?? ''}`.trim(),
    );
  }

  const gone =
    state.selected !== null && !openThread(next)
      ? before.get(state.selected)
      : undefined;
  if (state.selected !== null && !openThread(next)) {
    const position =
      state.inbox?.waiting.findIndex(t => t.number === state.selected) ?? -1;
    next = {
      ...next,
      view: QUESTION,
      selected: at(inbox.waiting, Math.max(0, position))?.number ?? null,
    };
    if (gone && inbox.damaged.some(d => d.number === gone.number))
      next.focus = focusOn(next, 'question');
    else if (gone) {
      const old = state.inbox?.answered.includes(gone);
      const text = old
        ? `P${gone.number} was old and is deleted now`
        : position < 0
          ? `P${gone.number} is no longer in Unclaimed`
          : `${gone.question.session} took its question back`;
      next = inform(
        { ...next, focus: focusOn(next, 'question') },
        'info',
        text,
        now,
      );
    }
  }
  if (
    state.inbox?.notPickedUp.some(t => t.number === state.selected) &&
    inbox.answered.some(t => t.number === state.selected)
  ) {
    const picked = openThread(next)!;
    const receipt = next.toasts.some(
      t => t.kind === 'delivery' && t.to && t.thread.number === picked.number,
    );
    if (picked.state === 'done' && !receipt) {
      const message = picked.reachedAsker
        ? `${picked.question.session} picked up your answer`
        : 'Answer picked up';
      next = inform(next, 'good', message, now);
    }
  }
  if (next.selected === null) next.selected = inbox.waiting[0]?.number ?? null;
  if (!state.inbox)
    next.filter =
      FILTERS.find(filter =>
        inbox[filter].some(t => t.number === next.selected),
      ) ?? 'waiting';
  if (!state.inbox) next.focus = focusOn(state, 'question');
  if (!state.inbox)
    next.looked = prune(
      state.looked,
      [...all(inbox), ...inbox.damaged].map(({ number }) => number),
    );

  if (state.inbox) {
    const arrived = inbox.waiting.filter(t => !waited.has(t.number));
    if (arrived.length === 1) {
      const { question } = arrived[0]!;
      next = say(
        next,
        `New question from ${sender(question)}: ${question.title}${question.blocked ? ' Blocked.' : ''}`,
      );
    } else if (arrived.length > 1) {
      next = say(next, `${arrived.length} new questions`);
    }
  }
  if (damaged.length > 0)
    next = inform(
      next,
      'problem',
      damaged.map(d => `P${d.number} can't be shown. ${d.problem}`).join(' '),
      now,
    );
  return next;
}

/** For what only makes sense while a question is open that still waits. */
function withDraft(
  state: State,
  change: (draft: Draft, question: Question, number: number) => State,
): State {
  const thread = answerable(state);
  if (!thread) return state;
  return change(draftOf(state, thread), thread.question, thread.number);
}

function whyRefused(error: AnswerError): string {
  switch (error.kind) {
    case 'stale':
      return 'Not sent, the question changed. Please look again';
    case 'notWaiting':
      return "Not sent, this question isn't open any more";
    case 'io':
      return `Not sent: ${error.message}`;
  }
}

/** What Pigeon does without being asked. */
const BY_ITSELF: Action['type'][] = ['loaded', 'refused', 'tooLate'];

const DEEDS: Action['type'][] = [
  'toggle',
  'answerPart',
  'openPart',
  'undoPart',
  'write',
];
/** With these the user does something with the open question, whichever way it was done: a key, a click, dictation, a screen reader. */
export const isDeed = (action: Action) =>
  DEEDS.includes(action.type) ||
  (action.type === 'show' && ['full', 'confirm'].includes(action.view.kind));

/** Keeps up which question is being looked at. */
function look(state: State, next: State, action: Action): State {
  const { type } = action;
  const thread = openThread(next);
  const open = thread && isWaiting(next, thread.number) ? thread : null;
  const chosen =
    type === 'select' || (type === 'step' && next.selected !== state.selected);
  // At the start there was none before.
  const now = state.inbox && 'now' in action ? action.now : -Infinity;
  const { looked, looking } = follow(next, open, chosen, now);
  return looked === next.looked && looking === next.looking
    ? next
    : { ...next, looked, looking };
}

export function reduce(state: State, action: Action): State {
  const next = look(state, change(state, action), action);
  if (!BY_ITSELF.includes(action.type) || !('now' in action)) {
    // The user's own answer or undo moves the numbers along.
    return next.numbers && next.inbox !== state.inbox
      ? { ...next, numbers: numbersOf({ ...next, numbers: null }) }
      : next;
  }
  const { selected } = next;
  const opened =
    selected !== null &&
    isWaiting(next, selected) &&
    !(selected === state.selected && isWaiting(state, selected));
  return opened && state.inbox
    ? { ...next, brought: { number: selected, at: action.now } }
    : next;
}

function change(state: State, action: Action): State {
  switch (action.type) {
    case 'loadFailed':
      return state.inbox
        ? inform(
            state,
            'problem',
            `Can't read the questions: ${action.problem}`,
            action.now,
          )
        : { ...state, loadProblem: action.problem };

    case 'loaded':
      return loaded(state, action);

    case 'settings': {
      const { inbox } = state;
      const { settings } = action;
      const moves = inbox && settings.inboxOrder !== state.settings.inboxOrder;
      return {
        ...state,
        settings,
        inbox: moves
          ? { ...inbox, waiting: inOrder(inbox.waiting, settings.inboxOrder) }
          : inbox,
      };
    }

    case 'update': {
      const next = { ...state, update: action.update };
      const news =
        action.update.state === 'ready' && state.update?.state !== 'ready';
      return news ? say(next, 'A new version of Pigeon is ready') : next;
    }

    case 'mac': {
      // A reason is out of date once the user has changed something there.
      const unchanged = (
        what: 'command' | 'skillLink' | 'codexLink' | 'antigravityLink',
      ) => state.mac?.[what] === action.mac[what];
      const old = <Problem>(
        what: 'command' | 'skillLink' | 'codexLink' | 'antigravityLink',
        problem: Problem,
      ) => (unchanged(what) ? problem : null);
      return {
        ...state,
        mac: action.mac,
        loginProblem:
          action.loginProblem === undefined
            ? state.loginProblem
            : action.loginProblem,
        commandProblem:
          action.commandProblem === undefined
            ? old('command', state.commandProblem)
            : action.commandProblem,
        skillProblem:
          action.skillProblem === undefined
            ? old('skillLink', state.skillProblem)
            : action.skillProblem,
        codexProblem:
          action.codexProblem === undefined
            ? unchanged('codexLink') && unchanged('command')
              ? state.codexProblem
              : null
            : action.codexProblem,
        antigravityProblem:
          action.antigravityProblem === undefined
            ? unchanged('antigravityLink') && unchanged('command')
              ? state.antigravityProblem
              : null
            : action.antigravityProblem,
        askProblem:
          action.askProblem === undefined
            ? state.askProblem
            : action.askProblem,
      };
    }

    case 'turned':
      return { ...state, turned: action.to };

    case 'select':
      return {
        ...state,
        selected: action.number,
        resume:
          state.selected !== null && isWaiting(state, state.selected)
            ? state.selected
            : state.resume,
        view: QUESTION,
        earlier: null,
        brought:
          action.late === undefined
            ? null
            : { number: action.number, at: action.late },
        focus: focusOn(state, action.place),
      };

    case 'filter': {
      if (!state.inbox || action.to === state.filter) return state;
      const next = say(
        { ...state, filter: action.to },
        `${FILTER_NAMES[action.to]}, ${state.inbox[action.to].length}`,
      );
      if (action.place) next.focus = focusOn(state, action.place);
      // An old question may stay open while one looks around, but the inbox is for what waits.
      if (
        action.to !== 'waiting' ||
        (state.selected !== null && isWaiting(state, state.selected))
      )
        return next;
      const { waiting } = state.inbox;
      const back = waiting.find(t => t.number === state.resume) ?? waiting[0];
      return { ...next, selected: back?.number ?? null, view: QUESTION };
    }

    case 'step': {
      const list = rowsOf(state);
      const position = list.findIndex(t => t.number === state.selected);
      const next = list[position + action.by];
      if (!next) return state;
      return reduce(state, {
        type: 'select',
        number: next.number,
        place: action.place,
      });
    }

    case 'focus':
      // Full size may lie over what gets the focus.
      return { ...state, view: QUESTION, focus: focusOn(state, action.place) };

    case 'write':
      return {
        ...state,
        notes: { ...state.notes, [action.number]: action.note },
      };

    case 'toggle':
      return withDraft(state, (draft, { options }) => {
        const on = draft.ticked.includes(action.option);
        const ticked = options
          .map(o => o.id)
          .filter(id =>
            id === action.option ? !on : draft.ticked.includes(id),
          );
        return {
          ...state,
          drafts: { ...state.drafts, [state.selected!]: { ...draft, ticked } },
        };
      });

    case 'read':
      return {
        ...state,
        reading: { ...state.reading, [action.number]: action.option },
      };

    case 'answerPart':
      return withDraft(state, (draft, { parts: asked }, number) => {
        const part = asked[draft.open];
        const note = (state.notes[number] ?? '').trim() || null;
        if (!part || (action.option === null && note === null)) return state;
        const answer = { option: action.option, note };
        const parts = draft.parts.with(draft.open, answer);
        const next = parts.indexOf(null);
        const open = next < 0 ? parts.length : next;
        const then = asked[open]
          ? `Next: ${asked[open].title}`
          : 'All answered, but not sent yet.';
        return {
          ...say(state, `${part.title} ${partWords(part, answer)}. ${then}`),
          notes: without(state.notes, number),
          drafts: { ...state.drafts, [number]: { ...draft, parts, open } },
          focus: focusOn(state, 'part'),
        };
      });

    case 'openPart':
      return withDraft(state, (draft, _, number) => ({
        ...state,
        // Own words can be changed, not only written again.
        notes: {
          ...state.notes,
          [number]: draft.parts[action.part]?.note ?? '',
        },
        drafts: { ...state.drafts, [number]: { ...draft, open: action.part } },
        focus: focusOn(state, 'part'),
      }));

    case 'undoPart': {
      const part = lastPart(state);
      if (part === null || !answerable(state)) return state;
      const opened = say(reduce(state, { type: 'openPart', part }), 'Undone');
      return withDraft(opened, (draft, _, number) => ({
        ...opened,
        drafts: {
          ...opened.drafts,
          [number]: { ...draft, parts: draft.parts.with(part, null) },
        },
      }));
    }

    case 'hold':
      return { ...state, numbers: action.on ? numbersOf(state) : null };

    case 'show':
      // They belong to the question that is hidden right now.
      if (looksBack(state) && ['full', 'confirm'].includes(action.view.kind))
        return state;
      return { ...state, view: action.view };

    case 'lookBack': {
      const thread = openThread(state);
      if (
        !thread ||
        action.on === looksBack(state) ||
        (action.on && thread.rounds.length === 0)
      )
        return state;
      if (action.on) {
        const earlier = {
          number: thread.number,
          revision: thread.revision,
          byKey: action.byKey ?? false,
        };
        return {
          ...state,
          view: QUESTION,
          earlier,
          focus: focusOn(state, 'question'),
        };
      }
      const cameBack =
        action.pressedAt === undefined
          ? null
          : { number: thread.number, at: action.pressedAt };
      return {
        ...state,
        earlier: null,
        cameBack,
        focus: focusOn(state, state.earlier?.byKey ? 'earlier' : 'question'),
      };
    }

    case 'touched': {
      const { looking } = state;
      if (!looking || looking.yours || !inFront(state)) return state;
      if (action.now - looking.since >= TOO_SOON_MS)
        return { ...state, ...touch(state) };
      // Right after Pigeon opened it, that was meant for the one before: a double click, a key pressed twice, the rest of a sentence.
      return action.writes
        ? { ...state, looking: { ...looking, since: action.now } }
        : state;
    }

    case 'seen':
      return state.looking?.long === false
        ? { ...state, ...enough(state) }
        : state;

    case 'answer': {
      const input = answerInput(state, action.option, action.now);
      const thread = openThread(state);
      if (!input || !thread || !state.inbox) return state;
      const position = state.inbox.waiting.indexOf(thread);
      const waiting = state.inbox.waiting.toSpliced(position, 1);
      const text = sentText(thread, input);
      const to = thread.question.session;
      const media = thread.question.options.find(
        o => o.id === input.option,
      )?.media;
      const next = at(waiting, position);
      const said = say(
        state,
        `${text} to ${to}.${next ? '' : ' Nobody is waiting.'}`,
      );
      const sent: Sent = {
        id: said.said.count,
        kind: 'sent',
        thread,
        // Undo and failed saves restore only the typed draft, never merge consent.
        note: state.notes[thread.number]?.trim() ?? '',
        draft: draftOf(state, thread),
        picture: media?.kind === 'image' ? media : null,
        text,
        until: action.now + state.settings.undoSeconds * 1000,
      };
      return {
        ...said,
        looked: mark(state.looked, thread),
        inbox: { ...state.inbox, waiting },
        selected: next?.number ?? null,
        view: QUESTION,
        notes: without(state.notes, thread.number),
        drafts: without(state.drafts, thread.number),
        // Whatever was read last, the chosen one is what one wants to see again.
        reading: input.option
          ? { ...state.reading, [thread.number]: input.option }
          : state.reading,
        toasts: [...withoutAnswer(state.toasts, thread.number), sent],
        focus: focusOn(state, 'question'),
      };
    }

    case 'refused':
      return inform(
        putBack(state, action.thread, action.note, action.draft),
        'problem',
        whyRefused(action.error),
        action.now,
      );

    case 'undo': {
      const sent = state.toasts.find(
        toast => toast.kind === 'sent' && toast.thread.number === action.number,
      );
      if (sent?.kind !== 'sent') return state;
      return say(putBack(state, sent.thread, sent.note, sent.draft), 'Undone');
    }

    case 'tooLate': {
      const position =
        state.inbox?.waiting.findIndex(t => t.number === action.number) ?? -1;
      let next = state;
      if (state.inbox && position >= 0) {
        const waiting = state.inbox.waiting.toSpliced(position, 1);
        next = { ...state, inbox: { ...state.inbox, waiting } };
        if (state.selected === action.number) {
          const selected = at(waiting, position)?.number ?? null;
          next = {
            ...next,
            selected,
            view: QUESTION,
            focus: focusOn(state, 'question'),
          };
        }
      }
      return inform(
        next,
        'problem',
        'Too late to undo, the answer is already on its way',
        action.now,
      );
    }

    case 'closeToast':
      return {
        ...state,
        toasts: state.toasts.flatMap(toast =>
          toast.id !== action.id
            ? toast
            : toast.kind === 'sent'
              ? { ...toast, closed: true as const }
              : [],
        ),
      };

    case 'tell':
      return inform(state, action.tone, action.text, action.now);

    case 'tick': {
      if (state.toasts.every(toast => toast.until > action.now)) return state;
      const toasts = state.toasts.flatMap((toast): Toast[] => {
        if (toast.until > action.now) return [toast];
        if (toast.kind !== 'sent' || toast.closed) return [];
        const { id, thread, picture, text } = toast;
        return [
          {
            id,
            kind: 'delivery',
            thread,
            picture,
            text,
            until: Infinity,
            to: null,
          },
        ];
      });
      return { ...state, toasts };
    }
  }
}
