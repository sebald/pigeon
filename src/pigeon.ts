import type { Bridge } from "./bridge";
import { answerInput, lastSent, openThread, reduce, start, type Action } from "./state";
import { answerToCopy } from "./text";
import type { AnswerError, Settings } from "./types.gen";

export type Pigeon = ReturnType<typeof createPigeon>;

/** Ties the pure state to the bridge. Everything that talks to the store is here. */
export function createPigeon(bridge: Bridge, settings: Settings) {
  let state = start(settings, bridge.first);
  const listeners = new Set<() => void>();
  // One thing at a time, in the order it was done.
  let queue: Promise<unknown> = Promise.resolve();
  // Counts what the user did. An inbox read before that is out of date and dropped.
  let deeds = 0;
  // Answers the store didn't take. There is nothing to undo then.
  const refused = new Set<number>();

  function dispatch(action: Action) {
    state = reduce(state, action);
    for (const run of listeners) run();
  }
  function load() {
    queue = queue.then(async () => {
      const before = deeds;
      try {
        const inbox = await bridge.inbox();
        if (before === deeds) dispatch({ type: "loaded", inbox, now: Date.now() });
      } catch (error) {
        dispatch({ type: "tell", text: `Can't read the questions: ${words(error)}`, now: Date.now() });
      }
    });
  }

  function send(option: string | null) {
    const now = Date.now();
    const input = answerInput(state, option, now);
    if (!input) return;
    dispatch({ type: "answer", option, now });
    const sent = lastSent(state);
    if (!sent) return;
    const { thread, note } = sent;
    deeds++;
    queue = queue.then(async () => {
      refused.delete(thread.number);
      try {
        await bridge.answer(input);
      } catch (error) {
        deeds++;
        refused.add(thread.number);
        dispatch({ type: "refused", thread, note, error: asAnswerError(error), now: Date.now() });
      }
    });
    load();
  }

  function changeSettings(change: Partial<Settings>) {
    const next = { ...state.settings, ...change };
    dispatch({ type: "settings", settings: next });
    // In the queue, so that the next answer already waits as long as was chosen.
    queue = queue.then(async () => {
      try {
        await bridge.saveSettings(next);
      } catch (error) {
        dispatch({ type: "tell", text: `Couldn't save the settings: ${words(error)}`, now: Date.now() });
      }
    });
  }

  bridge.onChanged(load);
  bridge.onOpenSettings(() => dispatch({ type: "show", view: { kind: "settings" } }));
  load();

  return {
    get: () => state,
    subscribe(run: () => void) {
      listeners.add(run);
      return () => void listeners.delete(run);
    },
    dispatch,
    send,

    /** Takes an option. One with a confirmation opens that first. */
    choose(id: string) {
      const option = openThread(state)?.question.options.find((o) => o.id === id);
      if (!option) return;
      if (option.confirm) dispatch({ type: "show", view: { kind: "confirm", option: id } });
      else send(id);
    },

    /** Takes back the answer to that question, or else the last one. */
    undo(number = lastSent(state)?.thread.number) {
      const before = state;
      if (number !== undefined) dispatch({ type: "undo", number });
      if (number === undefined || state === before) return;
      deeds++;
      queue = queue.then(async () => {
        if (refused.has(number)) return;
        try {
          await bridge.undo(number);
        } catch {
          deeds++;
          dispatch({ type: "tooLate", number, now: Date.now() });
        }
      });
      load();
    },

    changeSettings,
    setSidebar(open: boolean) {
      if (open !== state.settings.sidebarOpen) changeSettings({ sidebarOpen: open });
    },

    async copyAnswer() {
      const thread = openThread(state);
      if (!thread) return;
      const text = await bridge.copy(answerToCopy(thread)).then(
        () => "Copied",
        () => "Couldn't copy the answer",
      );
      dispatch({ type: "tell", text, now: Date.now() });
    },
  };
}

const words = (error: unknown) => (error instanceof Error ? error.message : String(error));

function asAnswerError(error: unknown): AnswerError {
  if (typeof error === "object" && error !== null && "kind" in error) return error as AnswerError;
  return { kind: "io", message: words(error) };
}
