import type { Assistant, Bridge, Feedback, MacSettingsPage } from './bridge';
import { anyReady, connectionOf, isReady, usesCommand } from './connection';
import type { Stage } from './departure';
import type { Looked } from './looked';
import {
  answerable,
  answerInput,
  CHANGE,
  inPart,
  isDeed,
  isWaiting,
  justBack,
  lastPart,
  lastSent,
  lostByRestart,
  openThread,
  reduce,
  QUESTION,
  SETTINGS,
  start,
  tooSoon,
  type Action,
} from './state';
import { answerToCopy } from './text';
import type { AnswerError, Settings } from './types.gen';

export type Pigeon = ReturnType<typeof createPigeon>;

/** Settings that can't be read must not keep the questions away. */
export async function openPigeon(bridge: Bridge, stage: Stage) {
  let problem: string | null = null;
  const settings = await bridge.settings().catch(error => {
    problem = words(error);
    return SETTINGS;
  });
  // Without it every question is new, that does no harm.
  const looked = await bridge.looked().catch(() => ({}));
  const pigeon = createPigeon(bridge, settings, stage, looked);
  if (problem !== null)
    pigeon.dispatch({
      type: 'tell',
      tone: 'problem',
      text: `Can't read the settings: ${problem}`,
      now: Date.now(),
    });
  return pigeon;
}

/** Ties the pure state to the bridge. Everything that talks to the store is here. */
export function createPigeon(
  bridge: Bridge,
  settings: Settings,
  stage: Stage,
  looked: Looked = {},
) {
  let state = start(settings, bridge.first, looked);
  const listeners = new Set<() => void>();
  // One thing at a time, in the order it was done.
  let queue: Promise<unknown> = Promise.resolve();
  // Counts what the user did. An inbox read before that is out of date and dropped.
  let deeds = 0;
  let loadId = 0;
  let loadAtTail = 0;
  let pendingWrites = 0;
  // Settings the user has changed here that aren't written down yet.
  let pendingSettings = 0;
  let booted!: () => void;
  const firstInbox = new Promise<void>(done => (booted = done));
  // Answers the store didn't take. There is nothing to undo then.
  const refused = new Set<number>();
  // From then on an answer might not be written down any more.
  let restarting = false;
  // The question of the last clicked notification, until the user opens another one.
  let clicked: number | null = null;
  // Two clicks at once are one.
  let connecting = false;
  // Guards concurrent mac() calls so stale responses never overwrite newer state or error flags.
  type MacProblems = {
    codexProblem?: string | null;
    antigravityProblem?: string | null;
    loginProblem?: string | null;
    commandProblem?: string | null;
    skillProblem?: string | null;
    askProblem?: string | null;
  };
  let macRequests = 0;
  let macApplied = 0;
  const problemApplied: Partial<Record<keyof MacProblems, number>> = {};

  function enqueue<T>(run: () => Promise<T> | T): Promise<T> {
    loadAtTail = 0;
    const next = queue.then(run);
    queue = next;
    return next;
  }

  function dispatch(action: Action) {
    // Space pressed twice on the way back from the earlier answers.
    if (
      action.type === 'show' &&
      action.view.kind === 'full' &&
      justBack(state, Date.now())
    )
      return;
    if (action.type === 'select' || action.type === 'step') clicked = null;
    const before = state.looked;
    state = reduce(state, action);
    if (isDeed(action))
      state = reduce(state, {
        type: 'touched',
        now: Date.now(),
        writes: action.type === 'write',
      });
    if (state.looked !== before) saveLooked(state.looked);
    for (const run of listeners) run();
    if (action.type === 'show' && action.view.kind === 'settings')
      void askMac({
        loginProblem: null,
        codexProblem: null,
        antigravityProblem: null,
        commandProblem: null,
        skillProblem: null,
        askProblem: null,
      });
  }
  /** In the queue, so a restart waits for it. If it fails, a question is new once more: nothing to bother the user with. */
  function saveLooked(looked: Looked) {
    void enqueue(() => bridge.saveLooked(looked).catch(() => {}));
  }
  /** Every time anew: the user may have changed it in the Mac's own settings. */
  async function askMac(problems: MacProblems = {}) {
    const request = ++macRequests;
    const mac = await bridge.mac().catch(() => null);
    if (!mac) return;
    const freshProblems: MacProblems = {};
    for (const key of Object.keys(problems) as (keyof MacProblems)[]) {
      const value = problems[key];
      if (value !== undefined && request > (problemApplied[key] ?? 0)) {
        freshProblems[key] = value;
      }
    }
    if (request > macApplied) {
      const prev = state.mac;
      macApplied = request;
      for (const key of Object.keys(freshProblems) as (keyof MacProblems)[])
        problemApplied[key] = request;
      // When a newer mac snapshot changes a field that clears an error, drop older responses' errors for it too.
      if (prev) {
        if (prev.command !== mac.command) {
          problemApplied.commandProblem = Math.max(
            problemApplied.commandProblem ?? 0,
            request,
          );
          problemApplied.codexProblem = Math.max(
            problemApplied.codexProblem ?? 0,
            request,
          );
          problemApplied.antigravityProblem = Math.max(
            problemApplied.antigravityProblem ?? 0,
            request,
          );
        }
        if (prev.skillLink !== mac.skillLink)
          problemApplied.skillProblem = Math.max(
            problemApplied.skillProblem ?? 0,
            request,
          );
        if (prev.codexLink !== mac.codexLink)
          problemApplied.codexProblem = Math.max(
            problemApplied.codexProblem ?? 0,
            request,
          );
        if (prev.antigravityLink !== mac.antigravityLink)
          problemApplied.antigravityProblem = Math.max(
            problemApplied.antigravityProblem ?? 0,
            request,
          );
      }
      dispatch({ type: 'mac', mac, ...freshProblems });
    } else if (Object.keys(freshProblems).length > 0 && state.mac) {
      const current = state.mac;
      const validProblems: MacProblems = {};
      for (const key of Object.keys(freshProblems) as (keyof MacProblems)[]) {
        const value = freshProblems[key];
        const stale =
          value !== null &&
          ((key === 'commandProblem' && current.command !== mac.command) ||
            (key === 'skillProblem' && current.skillLink !== mac.skillLink) ||
            (key === 'codexProblem' &&
              (current.codexLink !== mac.codexLink ||
                current.command !== mac.command)) ||
            (key === 'antigravityProblem' &&
              (current.antigravityLink !== mac.antigravityLink ||
                current.command !== mac.command)));
        if (!stale) {
          problemApplied[key] = request;
          validProblems[key] = value;
        }
      }
      if (Object.keys(validProblems).length > 0)
        dispatch({ type: 'mac', mac: current, ...validProblems });
    }
  }
  function load() {
    if (loadAtTail !== 0) return queue;
    const id = ++loadId;
    loadAtTail = id;
    queue = queue.then(async () => {
      if (loadAtTail === id) loadAtTail = 0;
      if (pendingWrites > 0) return;
      const before = deeds;
      try {
        const [inbox, settings] = await Promise.all([
          bridge.inbox(),
          // Someone else may have changed the file. If it can't be read, they stay as they are.
          bridge.settings().catch(() => null),
        ]);
        if (
          settings &&
          pendingSettings === 0 &&
          !same(settings, state.settings)
        )
          dispatch({ type: 'settings', settings });
        if (before === deeds && pendingWrites === 0)
          dispatch({ type: 'loaded', inbox, now: Date.now() });
      } catch (error) {
        if (before === deeds && pendingWrites === 0)
          dispatch({
            type: 'loadFailed',
            problem: words(error),
            now: Date.now(),
          });
      } finally {
        booted();
      }
    });
    return queue;
  }

  function send(option: string | null) {
    const now = Date.now();
    const input =
      restarting || stage.covered() ? null : answerInput(state, option, now);
    if (!input) return;
    const go = stage.away(input);
    dispatch({ type: 'answer', option, now });
    go();
    const sent = lastSent(state);
    if (!sent) return;
    const { thread, note, draft } = sent;
    deeds++;
    pendingWrites++;
    void enqueue(async () => {
      refused.delete(thread.number);
      try {
        await bridge.answer(input);
      } catch (error) {
        deeds++;
        refused.add(thread.number);
        dispatch({
          type: 'refused',
          thread,
          note,
          draft,
          error: asAnswerError(error),
          now: Date.now(),
        });
      } finally {
        pendingWrites--;
      }
    });
    load();
  }

  /** Says why if it couldn't be saved. */
  function changeSettings(change: Partial<Settings>): Promise<string | null> {
    const before = state.settings.allSessionsAsk;
    const beforeAntigravity = state.settings.antigravityAsk;
    const next = { ...state.settings, ...change };
    dispatch({ type: 'settings', settings: next });
    pendingSettings++;
    // In the queue, so that the next answer already waits as long as was chosen.
    return enqueue(async () => {
      try {
        await bridge.saveSettings(next);
        return null;
      } catch (error) {
        dispatch({
          type: 'tell',
          tone: 'problem',
          text: `Couldn't save the settings: ${words(error)}`,
          now: Date.now(),
        });
        // The sessions read these from the file, so here it must not say anything else.
        const rollback: Partial<Settings> = {};
        if ('allSessionsAsk' in change) rollback.allSessionsAsk = before;
        if ('antigravityAsk' in change)
          rollback.antigravityAsk = beforeAntigravity;
        if (Object.keys(rollback).length > 0)
          dispatch({
            type: 'settings',
            settings: { ...state.settings, ...rollback },
          });
        return words(error);
      } finally {
        pendingSettings--;
      }
    });
  }

  bridge.onChanged(load);
  bridge.onOpenSettings(() =>
    dispatch({ type: 'show', view: { kind: 'settings' } }),
  );
  function openClicked(number: number, again = false) {
    load();
    void enqueue(() => {
      if (again && clicked !== number) return;
      if (!isWaiting(state, number)) {
        // The read may have been skipped for a later answer or undo. Look again after that.
        if (pendingWrites > 0) openClicked(number, true);
        return;
      }
      dispatch({ type: 'filter', to: 'waiting' });
      dispatch({
        type: 'select',
        number,
        place: 'question',
        // The user has gone on since, so the next click may be meant for another question.
        ...(again && { late: Date.now() }),
      });
    });
  }
  bridge.onOpenQuestion(number => {
    clicked = number;
    openClicked(number);
  });
  bridge.onInFront(() => void askMac());
  bridge.onUpdate(update => dispatch({ type: 'update', update }));
  void askMac()
    .then(() => firstInbox)
    .then(() => queue)
    .then(() => {
      // The empty inbox says it itself when no assistant is ready. With questions in it, or another
      // assistant still connected, nobody would notice that one connection was lost.
      const lostClaude =
        state.settings.allSessionsAsk &&
        state.mac &&
        ['none', 'half'].includes(connectionOf(state.mac, 'claude').state);
      const lostAntigravity =
        state.settings.antigravityAsk &&
        state.mac &&
        ['none', 'half'].includes(connectionOf(state.mac, 'antigravity').state);
      if (
        (lostClaude || lostAntigravity) &&
        (state.inbox?.waiting.length || anyReady(state.mac))
      ) {
        const message =
          lostClaude && lostAntigravity
            ? "Claude and Antigravity aren't connected any more. Connect them again in the settings"
            : lostAntigravity
              ? "Antigravity isn't connected any more. Connect it again in the settings"
              : "Claude isn't connected any more. Connect it again in the settings";
        dispatch({
          type: 'tell',
          tone: 'problem',
          text: message,
          now: Date.now(),
        });
      }
    });

  return {
    get: () => state,
    subscribe(run: () => void) {
      listeners.add(run);
      return () => void listeners.delete(run);
    },
    dispatch,
    retryLoad: load,
    send,

    /** Takes an option. One with a confirmation opens that first. */
    choose(id: string) {
      const thread = answerable(state);
      if (!thread || stage.covered() || tooSoon(state, Date.now())) return;
      if (inPart(state, thread))
        return dispatch({ type: 'answerPart', option: id });
      if (thread.question.several)
        return dispatch({ type: 'toggle', option: id });
      const option = thread.question.options.find(o => o.id === id);
      if (!option) return;
      if (id === CHANGE && !state.notes[thread.number]?.trim())
        dispatch({ type: 'focus', place: 'note' });
      else if (option.confirm)
        dispatch({ type: 'show', view: { kind: 'confirm', option: id } });
      else send(id);
    },

    /** What is written, as the answer to the open part or to the whole question. */
    sendWritten() {
      if (stage.covered() || tooSoon(state, Date.now())) return;
      const thread = openThread(state);
      if (thread && inPart(state, thread))
        dispatch({ type: 'answerPart', option: null });
      else send(null);
    },

    /** The last thing the user did: the answer to a part, or else what was sent last. */
    undoLast() {
      if (lastPart(state) !== null) dispatch({ type: 'undoPart' });
      else this.undo();
    },

    /** Takes back the answer to that question, or else the last one. */
    undo(number = lastSent(state)?.thread.number) {
      if (restarting) return;
      const before = state;
      if (number !== undefined) dispatch({ type: 'undo', number });
      if (number === undefined || state === before) return;
      stage.back();
      deeds++;
      pendingWrites++;
      void enqueue(async () => {
        try {
          if (refused.has(number)) return;
          try {
            await bridge.undo(number);
          } catch {
            deeds++;
            dispatch({ type: 'tooLate', number, now: Date.now() });
          }
        } finally {
          pendingWrites--;
        }
      });
      load();
    },

    /** The switch goes there at once, and back if the Mac says something else. */
    async openAtLogin(on: boolean) {
      if (state.mac)
        dispatch({
          type: 'mac',
          mac: { ...state.mac, openAtLogin: on },
          loginProblem: null,
        });
      await askMac({
        loginProblem: await bridge.openAtLogin(on).then(() => null, words),
      });
    },
    giveFeedback: (what: Feedback) => void bridge.giveFeedback(what),
    async setCodexAsk(on: boolean) {
      if (connecting || !state.mac) return;
      connecting = true;
      const before = state.mac;
      dispatch({
        type: 'mac',
        mac: { ...before, codexAsk: on },
        codexProblem: null,
      });
      try {
        const codexProblem = await bridge
          .setCodexAsk(on)
          .then(() => null, words);
        if (codexProblem && state.mac)
          dispatch({
            type: 'mac',
            mac: { ...state.mac, codexAsk: before.codexAsk },
            codexProblem,
          });
        await askMac({ codexProblem });
      } finally {
        connecting = false;
      }
    },
    async setCodex(on: boolean) {
      if (connecting || !state.mac) return;
      connecting = true;
      try {
        const { ours } = state.mac;
        const shared = usesCommand(state.mac, 'codex');
        let codexProblem: string | null = null;
        if (on) {
          if (state.mac.codexLink !== 'linked')
            codexProblem = await bridge
              .linkSkill('codex')
              .then(() => null, words);
          if (!codexProblem && state.mac.command !== 'linked')
            codexProblem = await bridge.linkCommand().then(() => null, words);
        } else {
          // Remove the startup hook before removing the command it runs.
          codexProblem = await bridge
            .setCodexAsk(false)
            .then(() => null, words);
          if (!codexProblem && ours.codex)
            codexProblem = await bridge
              .unlinkSkill('codex')
              .then(() => null, words);
          if (!codexProblem && ours.command && !shared)
            codexProblem = await bridge.unlinkCommand().then(() => null, words);
        }
        await askMac({ codexProblem });
      } finally {
        connecting = false;
      }
    },
    async setAntigravity(on: boolean) {
      if (connecting || !state.mac) return;
      connecting = true;
      try {
        const { ours } = state.mac;
        const shared = usesCommand(state.mac, 'antigravity');
        let antigravityProblem: string | null = null;
        if (on) {
          if (state.mac.antigravityLink !== 'linked')
            antigravityProblem = await bridge
              .linkSkill('antigravity')
              .then(() => null, words);
          if (!antigravityProblem && state.mac.command !== 'linked')
            antigravityProblem = await bridge
              .linkCommand()
              .then(() => null, words);
          await askMac({ antigravityProblem });
          if (!antigravityProblem && isReady(state.mac, 'antigravity')) {
            const askProblem = await changeSettings({ antigravityAsk: true });
            if (askProblem !== null)
              await askMac({ antigravityProblem: askProblem });
          }
        } else {
          // Turn off auto-ask first so new sessions aren't told to use a removed command.
          const askProblem = await changeSettings({ antigravityAsk: false });
          if (askProblem !== null) {
            await askMac({ antigravityProblem: askProblem });
            return;
          }
          if (ours.antigravity)
            antigravityProblem = await bridge
              .unlinkSkill('antigravity')
              .then(() => null, words);
          if (!antigravityProblem && ours.command && !shared)
            antigravityProblem = await bridge
              .unlinkCommand()
              .then(() => null, words);
          await askMac({ antigravityProblem });
        }
      } finally {
        connecting = false;
      }
    },
    async connect() {
      if (connecting || !state.mac) return;
      connecting = true;
      try {
        const { command, skill } = connectionOf(state.mac, 'claude');
        // Also if it is there: a link from an older version gets its note.
        const linked = await bridge.linkCommand().then(() => null, words);
        const commandProblem = command === 'there' ? null : linked;
        const skillProblem =
          skill === 'there'
            ? null
            : await bridge.linkSkill('claude').then(() => null, words);
        dispatch({ type: 'turned', to: null });
        await askMac({ commandProblem, skillProblem, askProblem: null });
        if (!isReady(state.mac, 'claude')) return;
        const askProblem = await changeSettings({ allSessionsAsk: true });
        if (askProblem === null) dispatch({ type: 'turned', to: 'connected' });
        else await askMac({ askProblem });
      } finally {
        connecting = false;
      }
    },
    /** Takes back what Pigeon added, and nothing else. */
    async disconnect() {
      if (connecting || !state.mac) return;
      connecting = true;
      try {
        const { ours } = state.mac;
        const shared = usesCommand(state.mac, 'claude');
        // First of all no session is told to ask here any more. If that fails, everything stays: told to ask but without the command is worse.
        const askProblem = await changeSettings({ allSessionsAsk: false });
        dispatch({ type: 'turned', to: 'disconnected' });
        if (askProblem !== null)
          return await askMac({
            commandProblem: null,
            skillProblem: null,
            askProblem,
          });
        const skillProblem = ours.skill
          ? await bridge.unlinkSkill('claude').then(() => null, words)
          : null;
        const commandProblem =
          ours.command && !shared
            ? await bridge.unlinkCommand().then(() => null, words)
            : null;
        await askMac({ commandProblem, skillProblem, askProblem: null });
      } finally {
        connecting = false;
      }
    },
    showSkillLink: (assistant: Assistant = 'claude') =>
      void bridge.showSkillLink(assistant).catch(() => {}),
    /** For the terminal. Says whether it worked, the settings lie over the toasts. */
    copyLine: (line: string) =>
      bridge.copy(line).then(
        () => true,
        () => false,
      ),
    openMacSettings: (page: MacSettingsPage) =>
      void bridge.openMacSettings(page),
    lookForUpdate: () => void bridge.lookForUpdate(),

    /** Asks first if something would be lost. `sure`: the user has said yes. */
    restart(sure = false) {
      if (restarting) return;
      if (!sure && lostByRestart(state).length > 0)
        return dispatch({ type: 'show', view: { kind: 'restart' } });
      restarting = true;
      dispatch({ type: 'show', view: QUESTION });
      // What was sent before is written down first.
      void queue.then(bridge.restartToUpdate).catch(error => {
        restarting = false;
        dispatch({
          type: 'tell',
          tone: 'problem',
          text: `Not updated. ${words(error)}`,
          now: Date.now(),
        });
      });
    },

    changeSettings,
    setSidebar(open: boolean) {
      if (open !== state.settings.sidebarOpen)
        changeSettings({ sidebarOpen: open });
    },

    async copyAnswer() {
      const thread = openThread(state);
      if (!thread) return;
      const copied = await bridge.copy(answerToCopy(thread)).then(
        () => true,
        () => false,
      );
      dispatch({
        type: 'tell',
        ...(copied
          ? { tone: 'good', text: 'Copied' }
          : { tone: 'problem', text: "Couldn't copy the answer" }),
        now: Date.now(),
      });
    },
  };
}

const words = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

const same = (a: Settings, b: Settings) =>
  (Object.keys(a) as (keyof Settings)[]).every(key => a[key] === b[key]);

function asAnswerError(error: unknown): AnswerError {
  if (typeof error === 'object' && error !== null && 'kind' in error)
    return error as AnswerError;
  return { kind: 'io', message: words(error) };
}
