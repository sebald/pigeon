import type { Bridge } from "./bridge";
import type { Stage } from "./departure";
import { answerInput, CHANGE, inPart, isWaiting, lastPart, lastSent, openThread, reduce, SETTINGS, start, tooSoon, type Action } from "./state";
import { answerToCopy } from "./text";
import type { AnswerError, Settings } from "./types.gen";

export type Pigeon = ReturnType<typeof createPigeon>;

/** Settings that can't be read must not keep the questions away. */
export async function openPigeon(bridge: Bridge, stage: Stage) {
  let problem: string | null = null;
  const settings = await bridge.settings().catch((error) => {
    problem = words(error);
    return SETTINGS;
  });
  const pigeon = createPigeon(bridge, settings, stage);
  if (problem !== null) pigeon.dispatch({ type: "tell", text: `Can't read the settings: ${problem}`, now: Date.now() });
  return pigeon;
}

/** Ties the pure state to the bridge. Everything that talks to the store is here. */
export function createPigeon(bridge: Bridge, settings: Settings, stage: Stage) {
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
    const input = stage.covered() ? null : answerInput(state, option, now);
    if (!input) return;
    const go = stage.away(input);
    dispatch({ type: "answer", option, now });
    go();
    const sent = lastSent(state);
    if (!sent) return;
    const { thread, note, draft } = sent;
    deeds++;
    queue = queue.then(async () => {
      refused.delete(thread.number);
      try {
        await bridge.answer(input);
      } catch (error) {
        deeds++;
        refused.add(thread.number);
        dispatch({ type: "refused", thread, note, draft, error: asAnswerError(error), now: Date.now() });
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
      const thread = openThread(state);
      if (!thread || !isWaiting(state, thread.number) || stage.covered() || tooSoon(state, Date.now())) return;
      if (inPart(state, thread)) return dispatch({ type: "answerPart", option: id });
      if (thread.question.several) return dispatch({ type: "toggle", option: id });
      const option = thread.question.options.find((o) => o.id === id);
      if (!option) return;
      if (id === CHANGE && !state.notes[thread.number]?.trim()) dispatch({ type: "focus", place: "note" });
      else if (option.confirm) dispatch({ type: "show", view: { kind: "confirm", option: id } });
      else send(id);
    },

    /** What is written, as the answer to the open part or to the whole question. */
    sendWritten() {
      if (stage.covered() || tooSoon(state, Date.now())) return;
      const thread = openThread(state);
      if (thread && inPart(state, thread)) dispatch({ type: "answerPart", option: null });
      else send(null);
    },

    /** The last thing the user did: the answer to a part, or else what was sent last. */
    undoLast() {
      if (lastPart(state) !== null) dispatch({ type: "undoPart" });
      else this.undo();
    },

    /** Takes back the answer to that question, or else the last one. */
    undo(number = lastSent(state)?.thread.number) {
      const before = state;
      if (number !== undefined) dispatch({ type: "undo", number });
      if (number === undefined || state === before) return;
      stage.back();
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
