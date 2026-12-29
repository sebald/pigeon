import { expect, test, vi } from 'vitest';

const tauri = vi.hoisted(() => ({ listening: () => {} }));
vi.mock('@tauri-apps/api/core', () => ({
  isTauri: () => true,
  invoke: vi.fn(),
  convertFileSrc: (path: string) => path,
}));
vi.mock('@tauri-apps/api/event', () => ({
  listen: () => new Promise<void>(done => (tauri.listening = done)),
}));

test('what changed while the page only began to listen is read too', async () => {
  const { connect } = await import('../../src/bridge');
  const run = vi.fn();
  (await connect()).onChanged(run);
  expect(run).not.toHaveBeenCalled();
  tauri.listening();
  await Promise.resolve();
  expect(run).toHaveBeenCalledTimes(1);
});
