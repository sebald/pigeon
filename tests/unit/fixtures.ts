import { reduce, start, type State } from '../../src/state';
import type {
  Inbox,
  Question,
  Option,
  Settings,
  Thread,
} from '../../src/types.gen';

export const NOW = Date.parse('2026-12-26T12:00:00Z');

/** Asked that many minutes before. */
export const ago = (minutes: number) => ({
  askedAt: new Date(NOW - minutes * 60_000).toISOString(),
});

export const option = (id: string, more: Partial<Option> = {}): Option => ({
  id,
  button: `Use ${id}`,
  caption: null,
  explanation: null,
  text: null,
  media: null,
  confirm: null,
  ...more,
});

export function thread(
  number: number,
  more: Partial<Thread> = {},
  question: Partial<Question> = {},
): Thread {
  return {
    number,
    revision: 1,
    state: 'waiting',
    askedAt: new Date(NOW).toISOString(),
    change: null,
    answer: null,
    history: [],
    rounds: [],
    listening: true,
    reachedAsker: false,
    question: {
      sessionId: null,
      session: `Session ${number}`,
      project: 'Test',
      work: 'test',
      title: `Question ${number}?`,
      context: '',
      text: null,
      several: false,
      parts: [],
      options: [option('A'), option('B')],
      recommend: { option: 'A', options: [], short: "I'd take A.", reason: '' },
      blocked: false,
      visual: false,
      media: [],
      facts: [],
      pullRequest: null,
      details: null,
      ...question,
    },
    ...more,
  };
}

export const inbox = (
  waiting: Thread[],
  notPickedUp: Thread[] = [],
  answered: Thread[] = [],
): Inbox => ({ waiting, notPickedUp, answered, damaged: [] });

export const settings: Settings = {
  theme: 'system',
  acceptWith: 'commandReturn',
  letterKeys: true,
  undoSeconds: 10,
  deleteAfterDays: 14,
  sidebarOpen: true,
  listPictures: true,
  inboxOrder: 'oldestFirst',
  pigeonPopsUp: true,
  recommendedStandsOut: false,
  textsToChoose: 'sideBySide',
  notifications: true,
  automaticUpdates: true,
  allSessionsAsk: false,
  antigravityAsk: false,
  zoom: 100,
};
export const UNDO_MS = settings.undoSeconds * 1000;

export const opened = (content: Inbox): State =>
  reduce(start(settings), { type: 'loaded', inbox: content, now: NOW });
