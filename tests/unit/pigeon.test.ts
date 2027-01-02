import { describe, expect, test, vi } from 'vitest';

import type { Bridge, Mac } from '../../src/bridge';
import type { Stage } from '../../src/departure';
import { createPigeon, openPigeon } from '../../src/pigeon';
import { reduce, SETTINGS, type Action } from '../../src/state';
import type { AnswerInput, Inbox, Question } from '../../src/types.gen';
import { inbox, NOW, opened, option, settings, thread } from './fixtures';

const stage: Stage = { away: () => () => {}, back() {}, covered: () => false };
const settle = () => new Promise(done => setTimeout(done, 5));

/** A store that remembers what reached it. Tests make single calls slow or fail. */
function store(numbers = [1, 2, 3], more: Partial<Bridge> = {}) {
  const calls: string[] = [];
  const answered = new Set<number>();
  let changed = () => {};
  const bridge: Bridge = {
    inbox: async () =>
      inbox(numbers.filter(n => !answered.has(n)).map(n => thread(n))),
    answer: async ({ number, option }: AnswerInput) => {
      calls.push(`answer ${number} ${option}`);
      answered.add(number);
    },
    undo: async number => {
      calls.push(`undo ${number}`);
      answered.delete(number);
    },
    settings: async () => settings,
    saveSettings: async () => {},
    looked: async () => ({}),
    saveLooked: async () => {},
    picture: path => path,
    copy: async () => {},
    onChanged: run => {
      changed = run;
      run();
    },
    onSwipe: () => () => {},
    onOpenSettings() {},
    onOpenQuestion() {},
    onUpdate() {},
    mac: async () => ({
      openAtLogin: false,
      loginBlocked: false,
      notificationsBlocked: false,
      command: 'linked',
      skills: { state: 'latest', version: '0.2.0' },
      skillLink: 'missing',
      codexLink: 'missing',
      codexAsk: false,
      antigravityLink: 'missing',
      pigeonHome: '/Users/pip/.pigeon',
      ours: { command: true, skill: false, codex: false, antigravity: false },
    }),
    openAtLogin: async () => {},
    openMacSettings: async () => {},
    linkCommand: async () => {},
    unlinkCommand: async () => {},
    setCodexAsk: async () => {},
    showSkillLink: async () => {},
    linkSkill: async () => {},
    unlinkSkill: async () => {},
    giveFeedback: async () => {},
    onInFront() {},
    lookForUpdate: async () => {},
    restartToUpdate: async () => {},
    first: null,
    ...more,
  };
  return { bridge, calls, answered, change: () => changed() };
}

test('a failed first read stays visible until retry succeeds', async () => {
  const { bridge } = store([1]);
  bridge.inbox = vi
    .fn(bridge.inbox)
    .mockRejectedValueOnce(new Error("Can't open the folder"));
  const pigeon = createPigeon(bridge, settings, stage);
  await settle();
  pigeon.dispatch({ type: 'tick', now: Date.now() + 60_000 });
  expect(pigeon.get().loadProblem).toBe("Can't open the folder");
  pigeon.retryLoad();
  await settle();
  expect(pigeon.get().loadProblem).toBeNull();
  expect(waiting(pigeon)).toEqual([1]);
});

const waiting = (pigeon: ReturnType<typeof createPigeon>) =>
  pigeon.get().inbox?.waiting.map(t => t.number);

describe("the settings can't be read", () => {
  test('the questions are there all the same, and it says so', async () => {
    const { bridge } = store([1], {
      settings: () => Promise.reject("settings.json can't be understood"),
    });
    const pigeon = await openPigeon(bridge, stage);
    await settle();
    expect(waiting(pigeon)).toEqual([1]);
    expect(pigeon.get().settings).toEqual(SETTINGS);
    expect(pigeon.get().toasts).toMatchObject([
      {
        kind: 'info',
        tone: 'problem',
        text: "Can't read the settings: settings.json can't be understood",
      },
    ]);
  });
});

describe('what was looked at', () => {
  test('is kept, and only written when it changes', async () => {
    const saved: unknown[] = [];
    const { bridge } = store([1, 2], {
      looked: async () => ({ 2: 1 }),
      saveLooked: async looked => void saved.push(looked),
    });
    const pigeon = await openPigeon(bridge, stage);
    await settle();
    expect(saved).toEqual([]);
    pigeon.dispatch({ type: 'seen' });
    pigeon.dispatch({ type: 'touched', now: Infinity });
    pigeon.dispatch({ type: 'touched', now: Infinity });
    await settle();
    expect(saved).toEqual([{ 1: 1, 2: 1 }]);
  });

  test('everything that is done with a question counts, whichever way it was done', async () => {
    const recommend = { option: 'A', options: [], short: '', reason: '' };
    const parts = ['Color?', 'Size?'].map(title => ({
      title,
      context: null,
      options: [option('A'), option('B')],
      recommend,
    }));
    const deeds: [Action, Partial<Question>][] = [
      [{ type: 'write', number: 1, note: 'hm' }, {}],
      [{ type: 'toggle', option: 'A' }, { several: true }],
      [
        { type: 'answerPart', option: 'A' },
        { parts, options: [] },
      ],
      [
        { type: 'openPart', part: 1 },
        { parts, options: [] },
      ],
      [{ type: 'show', view: { kind: 'full', shot: 0, from: 'picture' } }, {}],
      [{ type: 'show', view: { kind: 'confirm', option: 'A' } }, {}],
    ];
    for (const [deed, content] of deeds) {
      const { bridge } = store([1], {
        inbox: async () => inbox([thread(1, {}, content)]),
      });
      const pigeon = createPigeon(bridge, settings, stage);
      await settle();
      pigeon.dispatch({ type: 'seen' });
      expect(pigeon.get().looked).toEqual({});
      pigeon.dispatch(deed);
      expect(pigeon.get().looked, deed.type).toEqual({ 1: 1 });
    }
  });

  test("can't be read or written: everything is new, and the questions work all the same", async () => {
    const { bridge, calls } = store([1, 2], {
      looked: () => Promise.reject('damaged'),
      saveLooked: () => Promise.reject('disk full'),
    });
    const pigeon = await openPigeon(bridge, stage);
    await settle();
    expect(pigeon.get().looked).toEqual({});
    pigeon.send('A');
    await settle();
    pigeon.send('A');
    await settle();
    expect(calls).toEqual(['answer 1 A', 'answer 2 A']);
    expect(pigeon.get().toasts.filter(toast => toast.kind !== 'sent')).toEqual(
      [],
    );
  });

  test('a session never learns about it: the answer says nothing', async () => {
    const answers: AnswerInput[] = [];
    const { bridge } = store([1], {
      answer: async input => void answers.push(input),
    });
    const pigeon = createPigeon(bridge, settings, stage);
    await settle();
    pigeon.send('A');
    await settle();
    expect(Object.keys(answers[0]!).sort()).toEqual([
      'note',
      'number',
      'option',
      'options',
      'parts',
      'revision',
    ]);
  });
});

describe('a click on the notification', () => {
  test('opens that question, also when Pigeon has only just started', async () => {
    const { bridge } = store([1, 2, 3], { onOpenQuestion: run => run(3) });
    const pigeon = createPigeon(bridge, settings, stage);
    await settle();
    expect(pigeon.get()).toMatchObject({ selected: 3, filter: 'waiting' });
  });

  test('goes back to the inbox from the other lists', async () => {
    let click: (number: number) => void = () => {};
    const { bridge } = store([1, 2], {
      onOpenQuestion: run => void (click = run),
    });
    const pigeon = createPigeon(bridge, settings, stage);
    await settle();
    pigeon.dispatch({ type: 'filter', to: 'answered' });
    click(2);
    await settle();
    expect(pigeon.get()).toMatchObject({ selected: 2, filter: 'waiting' });
  });

  test('changes nothing if the question is gone', async () => {
    const { bridge } = store([1, 2], { onOpenQuestion: run => run(9) });
    const pigeon = createPigeon(bridge, settings, stage);
    await settle();
    expect(pigeon.get().selected).toBe(1);
  });
});

describe('open at login', () => {
  test('shows what the Mac says, also after it was changed there', async () => {
    const mac: Mac = {
      openAtLogin: true,
      loginBlocked: false,
      notificationsBlocked: false,
      command: 'linked',
      skills: { state: 'latest', version: '0.2.0' },
      skillLink: 'missing',
      codexLink: 'missing',
      codexAsk: false,
      antigravityLink: 'missing',
      pigeonHome: '/Users/pip/.pigeon',
      ours: { command: true, skill: false, codex: false, antigravity: false },
    };
    let front = () => {};
    const { bridge } = store([1], {
      mac: async () => ({ ...mac }),
      onInFront: run => void (front = run),
    });
    const pigeon = createPigeon(bridge, settings, stage);
    await settle();
    expect(pigeon.get().mac?.openAtLogin).toBe(true);
    mac.openAtLogin = false;
    front();
    await settle();
    expect(pigeon.get().mac?.openAtLogin).toBe(false);
  });

  test("goes back and says why if the Mac doesn't want to. The next time the settings open, that is gone", async () => {
    const { bridge } = store([1], {
      openAtLogin: () => Promise.reject('Not allowed.'),
    });
    const pigeon = createPigeon(bridge, settings, stage);
    await settle();
    const done = pigeon.openAtLogin(true);
    expect(pigeon.get().mac?.openAtLogin).toBe(true);
    await done;
    expect(pigeon.get()).toMatchObject({
      mac: { openAtLogin: false },
      loginProblem: 'Not allowed.',
    });
    pigeon.dispatch({ type: 'show', view: { kind: 'settings' } });
    await settle();
    expect(pigeon.get().loginProblem).toBe(null);
  });
});

describe('restart to update', () => {
  const ready = { version: '0.1.0', state: 'ready', next: '0.2.0' } as const;

  test('only after the last answer is written down, and nothing is sent after that', async () => {
    const { bridge, calls } = store([1, 2], {
      onUpdate: run => run(ready),
      restartToUpdate: async () => void calls.push('restart'),
    });
    const answer = bridge.answer;
    bridge.answer = async input => {
      await settle();
      return answer(input);
    };
    const pigeon = createPigeon(bridge, settings, stage);
    await settle();
    pigeon.send('A');
    pigeon.restart();
    expect(pigeon.get().view.kind).toBe('restart'); // it can't be taken back afterwards
    expect(calls).toEqual([]);
    pigeon.restart(true);
    pigeon.send('B');
    pigeon.undo();
    await settle();
    await settle();
    expect(calls).toEqual(['answer 1 A', 'restart']);
  });

  test('at once if there is nothing to lose. If it fails, it says why and goes on', async () => {
    const { bridge, calls } = store([1], {
      restartToUpdate: () => Promise.reject('The disk is full.'),
    });
    const pigeon = createPigeon(bridge, settings, stage);
    await settle();
    pigeon.restart();
    await settle();
    expect(pigeon.get().toasts).toMatchObject([
      { text: 'Not updated. The disk is full.' },
    ]);
    pigeon.send('A');
    await settle();
    expect(calls).toEqual(['answer 1 A']);
  });
});

describe('a slow store', () => {
  test('gets answers and undos in the order they were done', async () => {
    const { bridge, calls } = store();
    const answer = bridge.answer;
    bridge.answer = async input => {
      await settle();
      return answer(input);
    };
    const pigeon = createPigeon(bridge, settings, stage);
    await settle();
    pigeon.send('A');
    pigeon.undo();
    pigeon.send('B');
    pigeon.send('A');
    await expect
      .poll(() => calls)
      .toEqual(['answer 1 A', 'undo 1', 'answer 1 B', 'answer 2 A']);
    await expect.poll(() => waiting(pigeon)).toEqual([3]);
  });

  test("an inbox read before an answer doesn't bring the question back", async () => {
    const { bridge, change } = store();
    const pigeon = createPigeon(bridge, settings, stage);
    await settle();
    const read = bridge.inbox;
    let release = () => {};
    bridge.inbox = async () => {
      const old = await read();
      await new Promise<void>(done => (release = done));
      return old;
    };
    change();
    await settle();
    bridge.inbox = read;
    pigeon.send('A');
    release();
    const seen: (number[] | undefined)[] = [];
    pigeon.subscribe(() => seen.push(waiting(pigeon)));
    await settle();
    expect(seen.every(numbers => !numbers?.includes(1))).toBe(true);
    expect(waiting(pigeon)).toEqual([2, 3]);
  });

  test('undoing while an answer is still in flight never flickers the question away', async () => {
    const { bridge, calls } = store();
    const inboxSpy = vi.fn(bridge.inbox);
    bridge.inbox = inboxSpy;
    const answer = bridge.answer;
    let releaseAnswer!: () => void;
    const answerGate = new Promise<void>(done => (releaseAnswer = done));
    bridge.answer = async input => {
      await answerGate;
      return answer(input);
    };
    const pigeon = createPigeon(bridge, settings, stage);
    await settle();
    inboxSpy.mockClear();

    pigeon.send('A');
    await Promise.resolve();
    pigeon.undo();
    const seen: (number[] | undefined)[] = [];
    const brought: unknown[] = [];
    pigeon.subscribe(() => {
      seen.push(waiting(pigeon));
      brought.push(pigeon.get().brought);
    });

    releaseAnswer();
    await expect.poll(() => calls).toEqual(['answer 1 A', 'undo 1']);
    await settle();
    expect(seen.every(numbers => numbers?.includes(1))).toBe(true);
    expect(brought.every(value => value === null)).toBe(true);
    expect(waiting(pigeon)).toEqual([1, 2, 3]);
    expect(inboxSpy).toHaveBeenCalledTimes(1);
  });

  test('answering two questions quickly never resurrects the second one as new', async () => {
    const { bridge, calls } = store();
    const answer = bridge.answer;
    let releaseFirst!: () => void;
    const firstGate = new Promise<void>(done => (releaseFirst = done));
    bridge.answer = async input => {
      if (input.number === 1) await firstGate;
      return answer(input);
    };
    const pigeon = createPigeon(bridge, settings, stage);
    await settle();

    pigeon.send('A');
    await Promise.resolve();
    pigeon.send('A');
    const seen: (number[] | undefined)[] = [];
    const announced: string[] = [];
    pigeon.subscribe(() => {
      seen.push(waiting(pigeon));
      announced.push(pigeon.get().said.text);
    });

    releaseFirst();
    await expect.poll(() => calls).toEqual(['answer 1 A', 'answer 2 A']);
    await settle();
    expect(seen.every(numbers => !numbers?.includes(2))).toBe(true);
    expect(announced.some(text => text.includes('New question'))).toBe(false);
    expect(waiting(pigeon)).toEqual([3]);
  });

  test.each(['undo', 'answer'])(
    'a clicked notification still opens its question if an %s follows before the last answer is saved',
    async next => {
      let click = (_number: number) => {};
      const numbers = [1, 2, 3];
      const { bridge, calls } = store(numbers, {
        onOpenQuestion: run => void (click = run),
      });
      const answer = bridge.answer;
      let releaseFirst!: () => void;
      const firstGate = new Promise<void>(done => (releaseFirst = done));
      bridge.answer = async input => {
        if (input.number === 1) await firstGate;
        return answer(input);
      };
      const pigeon = createPigeon(bridge, settings, stage);
      await settle();

      pigeon.send('A');
      await Promise.resolve();
      numbers.push(9);
      click(9);
      if (next === 'undo') pigeon.undo();
      else pigeon.send('A');

      releaseFirst();
      await expect.poll(() => pigeon.get().selected).toBe(9);
      expect(calls).toEqual([
        'answer 1 A',
        next === 'undo' ? 'undo 1' : 'answer 2 A',
      ]);
      // It came late, so a click meant for the question before doesn't answer it.
      pigeon.send('A');
      await settle();
      expect(calls).toHaveLength(2);
      expect(waiting(pigeon)).toContain(9);
    },
  );

  test.each(['another notification', 'the list'])(
    'a clicked notification that has to wait gives way to a question opened from %s',
    async from => {
      let click = (_number: number) => {};
      const numbers = [1, 2, 3, 4];
      const { bridge, calls } = store(numbers, {
        onOpenQuestion: run => void (click = run),
      });
      const answer = bridge.answer;
      let releaseFirst!: () => void;
      const firstGate = new Promise<void>(done => (releaseFirst = done));
      bridge.answer = async input => {
        if (input.number === 1) await firstGate;
        return answer(input);
      };
      const pigeon = createPigeon(bridge, settings, stage);
      await settle();

      pigeon.send('A');
      await Promise.resolve();
      numbers.push(9);
      click(9);
      pigeon.send('A');
      if (from === 'the list')
        pigeon.dispatch({ type: 'select', number: 4, place: 'question' });
      else click(4);

      releaseFirst();
      await expect.poll(() => calls).toEqual(['answer 1 A', 'answer 2 A']);
      await settle();
      expect(waiting(pigeon)).toEqual([3, 4, 9]);
      expect(pigeon.get().selected).toBe(4);
    },
  );

  test('coalesces bursts of change events and avoids a duplicate boot read', async () => {
    let fireChanged = () => {};
    const { bridge } = store([1, 2], {
      onChanged: run => {
        fireChanged = run;
        // Mirrors Tauri bridge.ts calling run() once listen() resolves.
        void Promise.resolve().then(run);
      },
    });
    const read = bridge.inbox;
    const inboxSpy = vi.fn(read);
    bridge.inbox = inboxSpy;
    createPigeon(bridge, settings, stage);
    await settle();
    expect(inboxSpy).toHaveBeenCalledTimes(1);

    inboxSpy.mockClear();
    let releaseSlow!: () => void;
    const slowGate = new Promise<void>(done => (releaseSlow = done));
    bridge.inbox = async () => {
      inboxSpy();
      const result = await read();
      await slowGate;
      return result;
    };
    fireChanged();
    await settle();
    // Five notifications arrive while the first read is in flight.
    bridge.inbox = inboxSpy;
    for (let i = 0; i < 5; i++) fireChanged();
    releaseSlow();
    await settle();
    // One in-flight read plus one coalesced trailing read.
    expect(inboxSpy).toHaveBeenCalledTimes(2);
  });
});

describe('concurrent mac checks', () => {
  const macState = (openAtLogin: boolean): Mac => ({
    openAtLogin,
    loginBlocked: false,
    notificationsBlocked: false,
    command: 'linked',
    skills: { state: 'latest', version: '0.2.0' },
    skillLink: 'missing',
    codexLink: 'missing',
    codexAsk: false,
    antigravityLink: 'missing',
    pigeonHome: '/Users/pip/.pigeon',
    ours: { command: true, skill: false, codex: false, antigravity: false },
  });

  test('a slower earlier mac() response does not overwrite a newer one', async () => {
    let front = () => {};
    const resolvers: ((mac: Mac) => void)[] = [];
    const { bridge } = store([1], {
      onInFront: run => void (front = run),
      mac: () => new Promise<Mac>(resolve => resolvers.push(resolve)),
    });
    const pigeon = createPigeon(bridge, settings, stage);
    // Boot fires mac #1; resolve it first.
    resolvers.shift()!(macState(false));
    await settle();
    expect(pigeon.get().mac?.openAtLogin).toBe(false);

    // Focus #2 (slow, stale) and focus #3 (fast, fresh).
    front();
    front();
    const resolveStale = resolvers.shift()!;
    const resolveFresh = resolvers.shift()!;
    resolveFresh(macState(true));
    await settle();
    expect(pigeon.get().mac?.openAtLogin).toBe(true);

    resolveStale(macState(false));
    await settle();
    expect(pigeon.get().mac?.openAtLogin).toBe(true);
  });

  test('an error from openAtLogin survives a faster in-front refresh, but not a newer settings clear', async () => {
    let front = () => {};
    const resolvers: ((mac: Mac) => void)[] = [];
    const { bridge } = store([1], {
      onInFront: run => void (front = run),
      openAtLogin: () => Promise.reject('Not allowed.'),
      mac: () => new Promise<Mac>(resolve => resolvers.push(resolve)),
    });
    const pigeon = createPigeon(bridge, settings, stage);
    resolvers.shift()!(macState(false));
    await settle();

    // openAtLogin fails and triggers mac #2 with loginProblem.
    const failed = pigeon.openAtLogin(true);
    await settle();
    // Concurrent in-front triggers mac #3 (no problems), which resolves first.
    front();
    const resolveErrorCheck = resolvers.shift()!;
    const resolveFront = resolvers.shift()!;
    resolveFront(macState(false));
    await settle();
    resolveErrorCheck(macState(true));
    await failed;
    expect(pigeon.get()).toMatchObject({
      mac: { openAtLogin: false },
      loginProblem: 'Not allowed.',
    });

    // Another openAtLogin error (#4) races with opening Settings (#5, clears loginProblem).
    const failedAgain = pigeon.openAtLogin(true);
    await settle();
    pigeon.dispatch({ type: 'show', view: { kind: 'settings' } });
    const resolveStaleError = resolvers.shift()!;
    const resolveSettings = resolvers.shift()!;
    resolveSettings(macState(false));
    await settle();
    resolveStaleError(macState(false));
    await failedAgain;
    expect(pigeon.get().loginProblem).toBeNull();
  });

  test('startup connection warning still fires when onChanged attaches after mac() resolves', async () => {
    let startListening!: () => void;
    const asks = { ...settings, allSessionsAsk: true };
    const { bridge } = store([1], {
      settings: async () => asks,
      mac: async () => ({
        ...macState(false),
        command: 'missing',
        skillLink: 'missing',
      }),
      onChanged: run => {
        startListening = run;
      },
    });
    const pigeon = createPigeon(bridge, asks, stage);
    // mac() finishes before onChanged triggers the first inbox load.
    await settle();
    expect(pigeon.get().mac).not.toBeNull();
    expect(pigeon.get().inbox).toBeNull();
    startListening();
    await settle();
    expect(pigeon.get().toasts).toMatchObject([
      {
        kind: 'info',
        tone: 'problem',
        text: "Claude isn't connected any more. Connect it again in the settings",
      },
    ]);
  });
});

describe('settings that someone else changed in the file', () => {
  /** The file, and the page beside it. */
  const file = (more: Partial<Bridge> = {}) => {
    const disk = { now: settings };
    const { bridge, change } = store([1], {
      settings: async () => disk.now,
      saveSettings: async next => void (disk.now = next),
      ...more,
    });
    return { disk, change, pigeon: createPigeon(bridge, settings, stage) };
  };

  test('are taken over, and saving another one keeps them', async () => {
    const { disk, change, pigeon } = file();
    await settle();
    disk.now = { ...settings, undoSeconds: 30, theme: 'dark' };
    change();
    await settle();
    expect(pigeon.get().settings).toEqual(disk.now);
    pigeon.setSidebar(false);
    await settle();
    expect(disk.now).toEqual({
      ...settings,
      undoSeconds: 30,
      theme: 'dark',
      sidebarOpen: false,
    });
  });

  test('never take back what the user changes while they are read', async () => {
    let answer!: () => void;
    const { change, pigeon } = file({
      settings: () => new Promise(done => (answer = () => done(settings))),
    });
    await settle();
    answer();
    await settle();
    change();
    await settle();
    pigeon.setSidebar(!settings.sidebarOpen);
    answer();
    await settle();
    expect(pigeon.get().settings.sidebarOpen).toBe(!settings.sidebarOpen);
  });

  test('are still taken over after the user has changed one here', async () => {
    const { disk, change, pigeon } = file();
    pigeon.setSidebar(!settings.sidebarOpen);
    await settle();
    disk.now = { ...disk.now, theme: 'dark' };
    change();
    await settle();
    expect(pigeon.get().settings).toEqual({
      ...settings,
      sidebarOpen: !settings.sidebarOpen,
      theme: 'dark',
    });
  });

  test("come back at the next change if the user's own couldn't be saved", async () => {
    const { change, pigeon } = file({
      saveSettings: () => Promise.reject('the disk is full'),
    });
    await settle();
    pigeon.setSidebar(!settings.sidebarOpen);
    await settle();
    expect(pigeon.get().settings.sidebarOpen).toBe(!settings.sidebarOpen);
    change();
    await settle();
    expect(pigeon.get().settings).toEqual(settings);
  });

  test("stay as they are if the file can't be read, and the questions come", async () => {
    const { change, pigeon } = file({
      settings: () => Promise.reject("settings.json can't be understood"),
    });
    await settle();
    change();
    await settle();
    expect(pigeon.get().settings).toEqual(settings);
    expect(waiting(pigeon)).toEqual([1]);
  });
});

test('an answer the store refuses comes back, and the next ones still go out', async () => {
  const { bridge, calls } = store();
  const answer = bridge.answer;
  bridge.answer = async input =>
    input.number === 1
      ? Promise.reject({ kind: 'io', message: 'disk full' })
      : answer(input);
  const pigeon = createPigeon(bridge, settings, stage);
  await settle();
  pigeon.send('A');
  pigeon.send('A');
  await settle();
  expect(calls).toEqual(['answer 2 A']);
  expect(waiting(pigeon)).toEqual([1, 3]);
  expect(pigeon.get().toasts.map(toast => toast.text)).toContain(
    'Not sent: disk full',
  );
});

test('a question that got damaged is named, not said to be taken back', () => {
  const before = opened(inbox([thread(1), thread(2)]));
  const broken: Inbox = {
    ...inbox([thread(2)]),
    damaged: [{ number: 1, problem: 'Line 2 is nonsense.' }],
  };
  const state = reduce(before, { type: 'loaded', inbox: broken, now: NOW });
  expect(state.selected).toBe(2);
  expect(state.toasts).toMatchObject([
    { text: "P1 can't be shown. Line 2 is nonsense." },
  ]);
  const again = reduce(
    { ...state, toasts: [] },
    { type: 'loaded', inbox: broken, now: NOW },
  );
  expect(again.toasts).toEqual([]);
});

describe('connecting Claude', () => {
  const needs = (change: Partial<Mac>): Mac => ({
    openAtLogin: false,
    loginBlocked: false,
    notificationsBlocked: false,
    command: 'missing',
    skills: { state: 'missing' },
    skillLink: 'missing',
    codexLink: 'missing',
    codexAsk: false,
    antigravityLink: 'missing',
    pigeonHome: '/Users/pip/.pigeon',
    ours: { command: false, skill: false, codex: false, antigravity: false },
    ...change,
  });

  test('a failed hook removal keeps Codex connected and shows the reason', async () => {
    const unlinkSkill = vi.fn(async () => {});
    const unlinkCommand = vi.fn(async () => {});
    const mac = needs({
      codexAsk: true,
      codexLink: 'linked',
      command: 'linked',
      ours: { codex: true, command: true, skill: false, antigravity: false },
    });
    const pigeon = createPigeon(
      store([], {
        mac: async () => mac,
        unlinkSkill,
        unlinkCommand,
        setCodexAsk: async () => {
          throw 'locked';
        },
      }).bridge,
      SETTINGS,
      stage,
    );
    await vi.waitFor(() => expect(pigeon.get().mac).not.toBeNull());
    await pigeon.setCodexAsk(false);
    expect(pigeon.get().mac?.codexAsk).toBe(true);
    await pigeon.setCodex(false);
    expect(pigeon.get().codexProblem).toBe('locked');
    expect(unlinkSkill).not.toHaveBeenCalled();
    expect(unlinkCommand).not.toHaveBeenCalled();
  });

  test('a Codex skill conflict leaves the command and Claude settings untouched', async () => {
    const linkCommand = vi.fn(async () => {});
    const pigeon = createPigeon(
      store([], {
        mac: async () => needs({ codexLink: 'other' }),
        linkCommand,
        linkSkill: async () => {
          throw 'already there';
        },
      }).bridge,
      SETTINGS,
      stage,
    );
    await vi.waitFor(() => expect(pigeon.get().mac).not.toBeNull());
    await pigeon.setCodex(true);
    expect(pigeon.get().codexProblem).toBe('already there');
    expect(pigeon.get().settings.allSessionsAsk).toBe(SETTINGS.allSessionsAsk);
    expect(linkCommand).not.toHaveBeenCalled();
  });

  test('two clicks at once are one, and only what is missing is added', async () => {
    let mac = needs({});
    const did: string[] = [];
    const pigeon = createPigeon(
      store([], {
        mac: async () => mac,
        linkCommand: async () => {
          did.push('command');
          mac = { ...mac, command: 'linked' };
        },
        linkSkill: async () => {
          did.push('skill');
          mac = { ...mac, skillLink: 'linked' };
        },
      }).bridge,
      SETTINGS,
      stage,
    );
    await vi.waitFor(() => expect(pigeon.get().mac).not.toBeNull());
    await Promise.all([pigeon.connect(), pigeon.connect()]);
    expect(did).toEqual(['command', 'skill']);
    expect(pigeon.get().settings.allSessionsAsk).toBe(true);
  });

  test("the switch stays off if one of the two didn't work", async () => {
    const pigeon = createPigeon(
      store([], {
        mac: async () => needs({ command: 'linked' }),
        linkSkill: async () => {
          throw 'no room';
        },
      }).bridge,
      SETTINGS,
      stage,
    );
    await vi.waitFor(() => expect(pigeon.get().mac).not.toBeNull());
    await pigeon.connect();
    expect(pigeon.get()).toMatchObject({
      skillProblem: 'no room',
      commandProblem: null,
      turned: null,
    });
    expect(pigeon.get().settings.allSessionsAsk).toBe(false);
  });

  test("the switch isn't on if that couldn't be saved", async () => {
    const pigeon = createPigeon(
      store([], {
        mac: async () => needs({ command: 'linked', skillLink: 'linked' }),
        saveSettings: () => Promise.reject('the disk is full'),
      }).bridge,
      SETTINGS,
      stage,
    );
    await vi.waitFor(() => expect(pigeon.get().mac).not.toBeNull());
    await pigeon.connect();
    expect(pigeon.get().settings.allSessionsAsk).toBe(false);
  });

  test("a command that is there gets its note too, and it doesn't matter if that fails", async () => {
    const linkCommand = vi.fn(async () => {
      throw 'the disk is full';
    });
    const pigeon = createPigeon(
      store([], {
        mac: async () => needs({ command: 'linked', skillLink: 'linked' }),
        linkCommand,
      }).bridge,
      SETTINGS,
      stage,
    );
    await vi.waitFor(() => expect(pigeon.get().mac).not.toBeNull());
    await pigeon.connect();
    expect(linkCommand).toHaveBeenCalledOnce();
    expect(pigeon.get()).toMatchObject({
      commandProblem: null,
      turned: 'connected',
    });
  });

  test('connected is only said once the switch is saved', async () => {
    let save: (why: unknown) => void = () => {};
    const pigeon = createPigeon(
      store([], {
        mac: async () => needs({ command: 'linked', skillLink: 'linked' }),
        saveSettings: () =>
          new Promise((_, no) => {
            save = no;
          }),
      }).bridge,
      SETTINGS,
      stage,
    );
    await vi.waitFor(() => expect(pigeon.get().mac).not.toBeNull());
    const done = pigeon.connect();
    await vi.waitFor(() =>
      expect(pigeon.get().settings.allSessionsAsk).toBe(true),
    );
    await new Promise(run => setTimeout(run));
    expect(pigeon.get().turned).toBeNull();
    save('the disk is full');
    await done;
    expect(pigeon.get()).toMatchObject({
      turned: null,
      askProblem: 'the disk is full',
    });
  });

  test("if turning it off can't be saved, the links stay and it says why", async () => {
    const did: string[] = [];
    const asks = { ...SETTINGS, allSessionsAsk: true };
    const pigeon = createPigeon(
      store([], {
        settings: async () => asks,
        mac: async () =>
          needs({
            command: 'linked',
            skillLink: 'linked',
            ours: {
              command: true,
              skill: true,
              codex: false,
              antigravity: false,
            },
          }),
        saveSettings: () => Promise.reject('the disk is full'),
        unlinkCommand: async () => void did.push('command'),
        unlinkSkill: async () => void did.push('skill'),
      }).bridge,
      asks,
      stage,
    );
    await vi.waitFor(() => expect(pigeon.get().mac).not.toBeNull());
    await pigeon.disconnect();
    expect(did).toEqual([]);
    expect(pigeon.get()).toMatchObject({
      askProblem: 'the disk is full',
      settings: { allSessionsAsk: true },
    });
  });

  test("Pigeon's own skill goes too if the plugin came later, and a link that leads nowhere", async () => {
    for (const change of [
      { command: 'linked', skillLink: 'installed' },
      { command: 'missing', skillLink: 'moved' },
    ] as const) {
      const did: string[] = [];
      const pigeon = createPigeon(
        store([], {
          mac: async () =>
            needs({
              ...change,
              ours: {
                command: true,
                skill: true,
                codex: false,
                antigravity: false,
              },
            }),
          unlinkCommand: async () => void did.push('command'),
          unlinkSkill: async () => void did.push('skill'),
        }).bridge,
        { ...SETTINGS, allSessionsAsk: true },
        stage,
      );
      await vi.waitFor(() => expect(pigeon.get().mac).not.toBeNull());
      await pigeon.disconnect();
      expect(did).toEqual(['skill', 'command']);
    }
  });

  test('disconnecting takes back only what Pigeon added', async () => {
    const did: string[] = [];
    const pigeon = createPigeon(
      store([], {
        mac: async () =>
          needs({
            command: 'linked',
            skillLink: 'installed',
            ours: {
              command: true,
              skill: false,
              codex: false,
              antigravity: false,
            },
          }),
        unlinkCommand: async () => void did.push('command'),
        unlinkSkill: async () => void did.push('skill'),
      }).bridge,
      { ...SETTINGS, allSessionsAsk: true },
      stage,
    );
    await vi.waitFor(() => expect(pigeon.get().mac).not.toBeNull());
    await pigeon.disconnect();
    expect(did).toEqual(['command']);
    expect(pigeon.get().settings.allSessionsAsk).toBe(false);
  });

  test('Antigravity connects, toggles antigravityAsk, and shares ~/.local/bin/pigeon with other assistants', async () => {
    let mac = needs({
      command: 'linked',
      codexLink: 'linked',
      ours: { command: true, skill: false, codex: true, antigravity: false },
    });
    const did: string[] = [];
    const pigeon = createPigeon(
      store([], {
        mac: async () => mac,
        linkSkill: async assistant => {
          did.push(`link:${assistant}`);
          if (assistant === 'antigravity')
            mac = {
              ...mac,
              antigravityLink: 'linked',
              ours: { ...mac.ours, antigravity: true },
            };
        },
        unlinkSkill: async assistant => {
          did.push(`unlink:${assistant}`);
          if (assistant === 'antigravity')
            mac = {
              ...mac,
              antigravityLink: 'missing',
              ours: { ...mac.ours, antigravity: false },
            };
        },
        unlinkCommand: async () => void did.push('unlink:command'),
      }).bridge,
      SETTINGS,
      stage,
    );
    await vi.waitFor(() => expect(pigeon.get().mac).not.toBeNull());
    await pigeon.setAntigravity(true);
    expect(did).toEqual(['link:antigravity']);
    expect(pigeon.get().settings.antigravityAsk).toBe(true);
    expect(pigeon.get().settings.allSessionsAsk).toBe(false);

    await pigeon.setAntigravity(false);
    // Codex still uses ~/.local/bin/pigeon, so disconnecting Antigravity keeps the command.
    expect(did).toEqual(['link:antigravity', 'unlink:antigravity']);
    expect(pigeon.get().settings.antigravityAsk).toBe(false);
  });

  test('disconnecting Antigravity keeps the plugin if saving antigravityAsk fails', async () => {
    const did: string[] = [];
    const initial = { ...SETTINGS, antigravityAsk: true };
    const pigeon = createPigeon(
      store([], {
        settings: async () => initial,
        mac: async () =>
          needs({
            command: 'linked',
            antigravityLink: 'linked',
            ours: {
              command: true,
              skill: false,
              codex: false,
              antigravity: true,
            },
          }),
        saveSettings: () => Promise.reject('the disk is full'),
        unlinkSkill: async () => void did.push('skill'),
        unlinkCommand: async () => void did.push('command'),
      }).bridge,
      initial,
      stage,
    );
    await vi.waitFor(() => expect(pigeon.get().mac).not.toBeNull());
    await pigeon.setAntigravity(false);
    expect(did).toEqual([]);
    expect(pigeon.get()).toMatchObject({
      antigravityProblem: 'the disk is full',
      settings: { antigravityAsk: true },
    });
  });

  test('startup connection warning fires when Antigravity loses its link, including on an empty inbox with another assistant ready', async () => {
    const initial = { ...SETTINGS, antigravityAsk: true };
    const { bridge } = store([], {
      settings: async () => initial,
      mac: async () =>
        needs({
          command: 'linked',
          skillLink: 'linked',
          antigravityLink: 'moved',
        }),
    });
    const pigeon = createPigeon(bridge, initial, stage);
    await settle();
    expect(pigeon.get().toasts).toMatchObject([
      {
        kind: 'info',
        tone: 'problem',
        text: "Antigravity isn't connected any more. Connect it again in the settings",
      },
    ]);
  });

  test('startup connection warning names both Claude and Antigravity when both lose their links', async () => {
    const initial = {
      ...SETTINGS,
      allSessionsAsk: true,
      antigravityAsk: true,
    };
    const { bridge } = store([1], {
      settings: async () => initial,
      mac: async () =>
        needs({
          command: 'missing',
          skillLink: 'moved',
          antigravityLink: 'moved',
        }),
    });
    const pigeon = createPigeon(bridge, initial, stage);
    await settle();
    expect(pigeon.get().toasts).toMatchObject([
      {
        kind: 'info',
        tone: 'problem',
        text: "Claude and Antigravity aren't connected any more. Connect them again in the settings",
      },
    ]);
  });

  test('disconnecting Antigravity removes the command when no other assistant uses it, and Claude keeps it when Antigravity does', async () => {
    const initial = {
      ...SETTINGS,
      allSessionsAsk: true,
      antigravityAsk: true,
    };
    let mac = needs({
      command: 'linked',
      skillLink: 'linked',
      antigravityLink: 'linked',
      ours: { command: true, skill: true, codex: false, antigravity: true },
    });
    const did: string[] = [];
    const pigeon = createPigeon(
      store([], {
        settings: async () => initial,
        mac: async () => mac,
        unlinkSkill: async assistant => {
          did.push(`unlink:${assistant}`);
          if (assistant === 'claude')
            mac = {
              ...mac,
              skillLink: 'missing',
              ours: { ...mac.ours, skill: false },
            };
          if (assistant === 'antigravity')
            mac = {
              ...mac,
              antigravityLink: 'missing',
              ours: { ...mac.ours, antigravity: false },
            };
        },
        unlinkCommand: async () => {
          did.push('unlink:command');
          mac = {
            ...mac,
            command: 'missing',
            ours: { ...mac.ours, command: false },
          };
        },
      }).bridge,
      initial,
      stage,
    );
    await vi.waitFor(() => expect(pigeon.get().mac).not.toBeNull());
    await pigeon.disconnect();
    // Antigravity still uses ~/.local/bin/pigeon.
    expect(did).toEqual(['unlink:claude']);
    await pigeon.setAntigravity(false);
    // Now no assistant uses ~/.local/bin/pigeon, so it goes too.
    expect(did).toEqual([
      'unlink:claude',
      'unlink:antigravity',
      'unlink:command',
    ]);
  });

  test('Antigravity command error clears when command recovers externally, and failed saveSettings rolls back antigravityAsk', async () => {
    let front = () => {};
    let mac = needs({
      command: 'missing',
      antigravityLink: 'linked',
      ours: { command: false, skill: false, codex: false, antigravity: true },
    });
    const pigeon = createPigeon(
      store([], {
        mac: async () => mac,
        onInFront: run => void (front = run),
        linkCommand: () => Promise.reject('permission denied'),
      }).bridge,
      SETTINGS,
      stage,
    );
    await vi.waitFor(() => expect(pigeon.get().mac).not.toBeNull());
    await pigeon.setAntigravity(true);
    expect(pigeon.get().antigravityProblem).toBe('permission denied');
    expect(pigeon.get().settings.antigravityAsk).toBe(false);

    // Command recovers externally while antigravityLink stays 'linked'.
    mac = { ...mac, command: 'linked' };
    front();
    await settle();
    expect(pigeon.get().antigravityProblem).toBeNull();

    // Connecting when saveSettings fails rolls back antigravityAsk.
    const rollbackPigeon = createPigeon(
      store([], {
        mac: async () =>
          needs({
            command: 'linked',
            antigravityLink: 'linked',
            ours: {
              command: true,
              skill: false,
              codex: false,
              antigravity: true,
            },
          }),
        saveSettings: () => Promise.reject('disk full'),
      }).bridge,
      SETTINGS,
      stage,
    );
    await vi.waitFor(() => expect(rollbackPigeon.get().mac).not.toBeNull());
    await rollbackPigeon.setAntigravity(true);
    expect(rollbackPigeon.get().settings.antigravityAsk).toBe(false);
    expect(rollbackPigeon.get().antigravityProblem).toBe('disk full');
  });

  test('setAntigravity(true) stops on plugin conflict without linking command or enabling antigravityAsk', async () => {
    const did: string[] = [];
    const pigeon = createPigeon(
      store([], {
        mac: async () =>
          needs({
            command: 'missing',
            antigravityLink: 'other',
            ours: {
              command: false,
              skill: false,
              codex: false,
              antigravity: false,
            },
          }),
        linkSkill: () => Promise.reject('something is already there'),
        linkCommand: async () => void did.push('link:command'),
      }).bridge,
      SETTINGS,
      stage,
    );
    await vi.waitFor(() => expect(pigeon.get().mac).not.toBeNull());
    await pigeon.setAntigravity(true);
    expect(did).toEqual([]);
    expect(pigeon.get().settings.antigravityAsk).toBe(false);
    expect(pigeon.get().antigravityProblem).toBe('something is already there');
  });

  test('no chat of Antigravity is told to ask here while something is still missing', async () => {
    const pigeon = createPigeon(
      store([], {
        linkSkill: async () => {},
        linkCommand: async () => {},
        mac: async () => needs({ command: 'other', antigravityLink: 'linked' }),
      }).bridge,
      SETTINGS,
      stage,
    );
    await vi.waitFor(() => expect(pigeon.get().mac).not.toBeNull());
    await pigeon.setAntigravity(true);
    expect(pigeon.get().settings.antigravityAsk).toBe(false);
  });

  test.each(['setCodex', 'setAntigravity'] as const)(
    '%s(true): the reason why it failed stays, also if the window came to the front meanwhile',
    async connect => {
      const link = connect === 'setCodex' ? 'codexLink' : 'antigravityLink';
      let front = () => {};
      let answerLate!: (mac: Mac) => void;
      let calls = 0;
      const halfway = needs({ [link]: 'linked' });
      const pigeon = createPigeon(
        store([], {
          onInFront: run => void (front = run),
          linkSkill: async () => {},
          linkCommand: () => Promise.reject('the folder is locked'),
          mac: async () => {
            calls++;
            if (calls === 1) return needs({});
            if (calls === 2)
              return new Promise<Mac>(resolve => (answerLate = resolve));
            return halfway;
          },
        }).bridge,
        SETTINGS,
        stage,
      );
      await vi.waitFor(() => expect(pigeon.get().mac).not.toBeNull());
      const connecting = pigeon[connect](true);
      await vi.waitFor(() => expect(answerLate).toBeTypeOf('function'));
      front();
      await vi.waitFor(() => expect(pigeon.get().mac?.[link]).toBe('linked'));
      answerLate(halfway);
      await connecting;
      expect(
        pigeon.get()[
          connect === 'setCodex' ? 'codexProblem' : 'antigravityProblem'
        ],
      ).toBe('the folder is locked');
    },
  );

  test.each(['setCodex', 'setAntigravity'] as const)(
    '%s(false) keeps the command if another assistant uses it, or if its own link could not be removed',
    async turnOff => {
      const did: string[] = [];
      const ours = {
        command: true,
        skill: false,
        codex: true,
        antigravity: true,
      };
      const pigeonWith = async (
        change: Partial<Mac>,
        unlink: () => Promise<void>,
      ) => {
        const pigeon = createPigeon(
          store([], {
            mac: async () => needs({ command: 'linked', ours, ...change }),
            setCodexAsk: async () => {},
            unlinkSkill: unlink,
            unlinkCommand: async () => void did.push('command'),
          }).bridge,
          SETTINGS,
          stage,
        );
        await vi.waitFor(() => expect(pigeon.get().mac).not.toBeNull());
        return pigeon;
      };
      const both = await pigeonWith(
        { codexLink: 'linked', antigravityLink: 'linked' },
        async () => {},
      );
      await both[turnOff](false);
      expect(did).toEqual([]);

      const own =
        turnOff === 'setCodex'
          ? ({ codexLink: 'linked' } as const)
          : ({ antigravityLink: 'linked' } as const);
      const stuck = await pigeonWith(own, () => Promise.reject('it is locked'));
      await stuck[turnOff](false);
      expect(did).toEqual([]);

      const alone = await pigeonWith(own, async () => {});
      await alone[turnOff](false);
      expect(did).toEqual(['command']);
    },
  );
});

test('opening a PR can include merge consent before there is a URL or a supplied confirmation', async () => {
  const request = thread(
    1,
    {},
    {
      title: 'Should I open a pull request?',
      options: [option('yes'), option('no')],
    },
  );
  const answer = vi.fn<Bridge['answer']>().mockResolvedValue(undefined);
  const { bridge } = store([1], {
    inbox: async () => inbox([request]),
    answer,
  });
  const pigeon = createPigeon(bridge, settings, stage);
  await settle();
  pigeon.choose('yes');
  expect(pigeon.get().view).toEqual({ kind: 'confirm', option: 'yes' });
  expect(answer).not.toHaveBeenCalled();
  pigeon.dispatch({
    type: 'show',
    view: { kind: 'confirm', option: 'yes', mergeIfGreen: true },
  });
  pigeon.send('yes');
  await settle();
  expect(answer).toHaveBeenCalledWith(
    expect.objectContaining({
      option: 'yes',
      note: expect.stringContaining(
        'Merge this PR without asking again only if CI passes',
      ),
    }),
  );
});
