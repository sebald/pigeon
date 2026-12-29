import { afterEach, expect, test, vi } from 'vitest';

import { run } from '../../src/spring';

afterEach(() => vi.unstubAllGlobals());

test('nothing moves backwards when the first frame began before it was asked for', () => {
  let frame: (now: number) => void = () => {};
  vi.stubGlobal('document', {
    documentElement: { setAttribute() {}, removeAttribute() {} },
  });
  vi.stubGlobal(
    'requestAnimationFrame',
    (next: typeof frame) => (frame = next),
  );
  vi.stubGlobal('performance', { now: () => 100 });
  const seen: number[] = [];
  run(seconds => seen.push(seconds) < 3);
  for (const now of [88, 104, 120]) frame(now);
  expect(seen).toEqual([0, 0.016, 0.016]);
});
