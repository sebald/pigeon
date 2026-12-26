import { reduce, start, type State } from "../../src/state";
import type { Inbox, Mail, Option, Settings, Thread } from "../../src/types.gen";

export const NOW = Date.parse("2026-12-26T12:00:00Z");

export const option = (id: string, more: Partial<Option> = {}): Option => ({
  id, button: `Use ${id}`, caption: null, media: null, confirm: null, ...more,
});

export function thread(number: number, more: Partial<Thread> = {}, mail: Partial<Mail> = {}): Thread {
  return {
    number, revision: 1, state: "waiting", askedAt: new Date(NOW).toISOString(), change: null, answer: null, history: [], listening: true,
    mail: {
      session: `Session ${number}`, project: "Test", work: "test", question: `Question ${number}?`, context: "",
      options: [option("A"), option("B")], recommend: { option: "A", short: "I'd take A.", reason: "" },
      blocked: false, visual: false, media: [], facts: [], pullRequest: null, details: null, ...mail,
    },
    ...more,
  };
}

export const inbox = (waiting: Thread[], notPickedUp: Thread[] = []): Inbox => ({ waiting, notPickedUp });

export const settings: Settings = {
  theme: "system", acceptWith: "commandReturn", letterKeys: true, undoSeconds: 10, deleteAfterDays: 14, sidebarOpen: true,
};
export const UNDO_MS = settings.undoSeconds * 1000;

export const opened = (content: Inbox): State =>
  reduce(start(settings), { type: "loaded", inbox: content, now: NOW });
