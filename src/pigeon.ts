import type { Bridge } from "./bridge";
import { answerInput, openThread, reduce, start, type Action } from "./state";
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
        dispatch({ type: "tell", text: `Can't read the mails: ${words(error)}`, now: Date.now() });
      }
    });
  }

  function send(option: string | null) {
    const now = Date.now();
    const input = answerInput(state, option, now);
    if (!input) return;
    dispatch({ type: "answer", option, now });
    const { status } = state;
    if (status?.kind !== "sent") return;
    const { thread, position, note } = status;
    deeds++;
    queue = queue.then(async () => {
      try {
        await bridge.answer(input);
      } catch (error) {
        deeds++;
        dispatch({ type: "refused", thread, position, option, note, error: asAnswerError(error), now: Date.now() });
      }
    });
    load();
  }

  bridge.onChanged(load);
  bridge.onSettingsChanged(() => void bridge.settings().then((next) => dispatch({ type: "settings", settings: next })));
  load();

  return {
    get: () => state,
    subscribe(run: () => void) {
      listeners.add(run);
      return () => void listeners.delete(run);
    },
    dispatch,
    send,

    /** Takes an option. One with a second question opens that first. */
    choose(id: string) {
      const option = openThread(state)?.mail.options.find((o) => o.id === id);
      if (!option) return;
      if (option.confirm) dispatch({ type: "show", view: { kind: "confirm", option: id } });
      else send(id);
    },

    undo() {
      if (state.status?.kind !== "sent") return;
      const { number } = state.status.thread;
      deeds++;
      dispatch({ type: "undo" });
      let failed = false;
      queue = queue.then(() => bridge.undo(number)).catch(() => (failed = true));
      load();
      queue = queue.then(() => {
        if (failed) dispatch({ type: "tell", text: "Too late to undo, the answer is already there", now: Date.now() });
      });
    },

    setSidebar(open: boolean) {
      if (open === state.settings.sidebarOpen) return;
      dispatch({ type: "sidebar", open });
      bridge.setSidebar(open).catch(() => {}); // Only the memory of it is lost.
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
