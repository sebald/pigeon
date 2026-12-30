import { beforeEach, expect, test, vi } from 'vitest';

type Handler = (event: { payload: unknown }) => void;

const tauri = vi.hoisted(() => {
  const active = new Map<string, Set<Handler>>();
  const pending: {
    event: string;
    handler: Handler;
    unlisten: ReturnType<typeof vi.fn>;
    resolve: () => void;
  }[] = [];
  return {
    active,
    pending,
    reset() {
      active.clear();
      pending.length = 0;
    },
    emit(event: string, payload?: unknown) {
      for (const handler of active.get(event) ?? []) handler({ payload });
    },
  };
});

vi.mock('@tauri-apps/api/core', () => ({
  isTauri: () => true,
  invoke: vi.fn(),
  convertFileSrc: (path: string) => path,
}));
vi.mock('@tauri-apps/api/event', () => ({
  listen: (event: string, handler: Handler) =>
    new Promise<() => void>(done => {
      const unlisten = vi.fn(() => {
        tauri.active.get(event)?.delete(handler);
      });
      tauri.pending.push({
        event,
        handler,
        unlisten,
        resolve: () => {
          const set = tauri.active.get(event) ?? new Set<Handler>();
          set.add(handler);
          tauri.active.set(event, set);
          done(unlisten);
        },
      });
    }),
}));

beforeEach(() => tauri.reset());

test('what changed while the page only began to listen is read too', async () => {
  const { connect } = await import('../../src/bridge');
  const run = vi.fn();
  const stop = (await connect()).onChanged(run);
  expect(run).not.toHaveBeenCalled();
  tauri.pending[0]!.resolve();
  await Promise.resolve();
  expect(run).toHaveBeenCalledTimes(1);
  stop();
  expect(tauri.pending[0]!.unlisten).toHaveBeenCalledTimes(1);
});

test('unsubscribing before listen resolves cleans up immediately and leaves only one active listener', async () => {
  const { connect } = await import('../../src/bridge');
  const bridge = await connect();

  // Simulates React StrictMode mount -> immediate unmount -> remount before listen() resolves.
  const first = vi.fn();
  const stopFirst = bridge.onSwipe(first);
  stopFirst();
  const second = vi.fn();
  const stopSecond = bridge.onSwipe(second);

  expect(tauri.pending).toHaveLength(2);
  tauri.pending[0]!.resolve();
  tauri.pending[1]!.resolve();
  await Promise.resolve();

  expect(tauri.pending[0]!.unlisten).toHaveBeenCalledTimes(1);
  expect(tauri.pending[1]!.unlisten).not.toHaveBeenCalled();
  expect(tauri.active.get('swipe')?.size).toBe(1);

  tauri.emit('swipe', { kind: 'move', x: 12 });
  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledWith({ kind: 'move', x: 12 });

  // Cleanup is idempotent.
  stopSecond();
  stopSecond();
  expect(tauri.pending[1]!.unlisten).toHaveBeenCalledTimes(1);
  expect(tauri.active.get('swipe')?.size).toBe(0);
});

test('unsubscribing onChanged before listen resolves skips the initial callback', async () => {
  const { connect } = await import('../../src/bridge');
  const run = vi.fn();
  const stop = (await connect()).onChanged(run);
  stop();
  tauri.pending[0]!.resolve();
  await Promise.resolve();
  expect(run).not.toHaveBeenCalled();
  expect(tauri.pending[0]!.unlisten).toHaveBeenCalledTimes(1);
});
