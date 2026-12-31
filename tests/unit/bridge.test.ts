import { beforeEach, expect, test, vi } from 'vitest';

type Handler = (event: { payload: unknown }) => void;
type Listening = { event: string; handler: Handler; ready(): void };

/** As in Tauri: a handler gets events at once, but how to stop it is only known later. */
const tauri = vi.hoisted(() => ({
  listening: [] as Listening[],
  unlistened: 0,
  invoke: vi.fn(),
}));
vi.mock('@tauri-apps/api/core', () => ({
  isTauri: () => true,
  invoke: tauri.invoke,
  convertFileSrc: (path: string) => path,
}));
vi.mock('@tauri-apps/api/event', () => ({
  listen: (event: string, handler: Handler) =>
    new Promise<() => void>(done => {
      const one: Listening = {
        event,
        handler,
        ready: () =>
          done(() => {
            tauri.unlistened++;
            tauri.listening = tauri.listening.filter(other => other !== one);
          }),
      };
      tauri.listening.push(one);
    }),
}));
const swipe = (x: number) => {
  for (const { event, handler } of tauri.listening)
    if (event === 'swipe') handler({ payload: { kind: 'move', x } });
};

beforeEach(() => {
  tauri.listening = [];
  tauri.unlistened = 0;
});

test('what changed while the page only began to listen is read too', async () => {
  const { connect } = await import('../../src/bridge');
  const run = vi.fn();
  (await connect()).onChanged(run);
  expect(run).not.toHaveBeenCalled();
  tauri.listening[0]!.ready();
  await Promise.resolve();
  expect(run).toHaveBeenCalledTimes(1);
});

test('stopped before Tauri listens: no swipe arrives, and only the next listener stays', async () => {
  const { connect } = await import('../../src/bridge');
  const bridge = await connect();
  const [first, second] = [vi.fn(), vi.fn()];
  // React's StrictMode does it like this in development.
  bridge.onSwipe(first)();
  bridge.onSwipe(second);
  swipe(1);
  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledWith({ kind: 'move', x: 1 });

  for (const { ready } of tauri.listening) ready();
  await Promise.resolve();
  expect(tauri.listening).toHaveLength(1);
  swipe(2);
  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledTimes(2);
});

test('stopped later: it stops at once, and only once', async () => {
  const { connect } = await import('../../src/bridge');
  const run = vi.fn();
  const stop = (await connect()).onSwipe(run);
  tauri.listening[0]!.ready();
  await Promise.resolve();
  swipe(1);
  stop();
  stop();
  swipe(2);
  expect(run).toHaveBeenCalledTimes(1);
  expect(tauri.unlistened).toBe(1);
});

test.each(['claude', 'codex', 'antigravity'] as const)(
  'the link of %s is the one that is made, removed and shown',
  async assistant => {
    tauri.invoke.mockClear();
    const { connect } = await import('../../src/bridge');
    const bridge = await connect();
    await bridge.linkSkill(assistant);
    await bridge.unlinkSkill(assistant);
    await bridge.showSkillLink(assistant);
    expect(tauri.invoke.mock.calls).toEqual([
      ['link_skill', { assistant }],
      ['unlink_skill', { assistant }],
      ['show_skill_link', { assistant }],
    ]);
  },
);
