import { beforeEach, expect, test, vi } from 'vitest';

type Handler = (event: { payload: unknown }) => void;

class MockChannel<T> {
  onmessage: (message: T) => void;
  constructor(onmessage?: (message: T) => void) {
    this.onmessage = onmessage ?? (() => {});
  }
}

const tauri = vi.hoisted(() => {
  const active = new Map<string, Set<Handler>>();
  const pending: {
    event: string;
    handler: Handler;
    unlisten: ReturnType<typeof vi.fn>;
    resolve: () => void;
  }[] = [];
  let nextSwipeId = 1;
  let activeSwipe: { id: number; channel: MockChannel<unknown> } | null = null;
  const pendingSwipes: {
    id: number;
    channel: MockChannel<unknown>;
    resolve: () => void;
  }[] = [];
  const unsubscribedSwipeIds: number[] = [];
  return {
    active,
    pending,
    pendingSwipes,
    unsubscribedSwipeIds,
    getActiveSwipe: () => activeSwipe,
    reset() {
      active.clear();
      pending.length = 0;
      nextSwipeId = 1;
      activeSwipe = null;
      pendingSwipes.length = 0;
      unsubscribedSwipeIds.length = 0;
    },
    emit(event: string, payload?: unknown) {
      for (const handler of active.get(event) ?? []) handler({ payload });
    },
    sendSwipe(payload: unknown) {
      activeSwipe?.channel.onmessage(payload);
    },
    subscribeSwipe(channel: MockChannel<unknown>) {
      const id = nextSwipeId++;
      return new Promise<number>(done => {
        pendingSwipes.push({
          id,
          channel,
          resolve: () => {
            activeSwipe = { id, channel };
            done(id);
          },
        });
      });
    },
    unsubscribeSwipe(id: number) {
      unsubscribedSwipeIds.push(id);
      if (activeSwipe?.id === id) activeSwipe = null;
      return Promise.resolve();
    },
  };
});

vi.mock('@tauri-apps/api/core', () => ({
  Channel: MockChannel,
  isTauri: () => true,
  invoke: vi.fn((command: string, args?: Record<string, unknown>) => {
    if (command === 'subscribe_swipe')
      return tauri.subscribeSwipe(args!.channel as MockChannel<unknown>);
    if (command === 'unsubscribe_swipe')
      return tauri.unsubscribeSwipe(args!.id as number);
    return Promise.resolve();
  }),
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

test('onSwipe uses a Tauri Channel and cleans up safely across StrictMode remounts', async () => {
  const { connect } = await import('../../src/bridge');
  const bridge = await connect();

  // Simulates React StrictMode mount -> immediate unmount -> remount before subscribe_swipe resolves.
  const first = vi.fn();
  const stopFirst = bridge.onSwipe(first);
  stopFirst();
  const second = vi.fn();
  const stopSecond = bridge.onSwipe(second);

  expect(tauri.pendingSwipes).toHaveLength(2);
  tauri.pendingSwipes[0]!.resolve();
  tauri.pendingSwipes[1]!.resolve();
  await Promise.resolve();

  // First subscription unsubscribes itself without clobbering the second channel.
  expect(tauri.unsubscribedSwipeIds).toEqual([1]);
  expect(tauri.getActiveSwipe()?.id).toBe(2);

  tauri.sendSwipe({ kind: 'move', x: 12 });
  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledWith({ kind: 'move', x: 12 });

  // Cleanup is idempotent and clears the active Rust channel.
  stopSecond();
  stopSecond();
  expect(tauri.unsubscribedSwipeIds).toEqual([1, 2]);
  expect(tauri.getActiveSwipe()).toBeNull();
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
