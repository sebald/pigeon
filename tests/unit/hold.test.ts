import { expect, test } from 'vitest';

import { hold, type Hold, type HoldEvent } from '../../src/hold';

const none = { metaKey: false, ctrlKey: false, altKey: false, shiftKey: false };
const down = (
  key: string,
  more: Partial<Extract<HoldEvent, { type: 'down' }>> = {},
): HoldEvent => ({
  type: 'down',
  key,
  ...none,
  metaKey: true,
  ours: false,
  ...more,
});
const up = (key: string): HoldEvent => ({ type: 'up', key });
const time: HoldEvent = { type: 'time' };
const run = (events: HoldEvent[], from: Hold = 'off') =>
  events.reduce(hold, from);

test('the numbers come after a moment and go with the key', () => {
  expect(run([down('Meta')])).toBe('waiting');
  expect(run([down('Meta'), time])).toBe('shown');
  expect(run([down('Meta'), time, up('Meta')])).toBe('off');
});

test('Ctrl does the same', () => {
  expect(run([down('Control', { metaKey: false, ctrlKey: true }), time])).toBe(
    'shown',
  );
  expect(
    run([
      down('Control', { metaKey: false, ctrlKey: true }),
      time,
      up('Control'),
    ]),
  ).toBe('off');
});

test('a quick Cmd + key never shows them, whoever the key belongs to', () => {
  expect(run([down('Meta'), down('1', { ours: true }), time])).toBe('off');
  expect(run([down('Meta'), down('c'), time])).toBe('off');
  expect(run([down('Meta'), up('Meta'), time])).toBe('off');
});

test('our own keys leave them there, so one can go on, any other ends it', () => {
  const shown = run([down('Meta'), time]);
  expect(
    run([down('1', { ours: true }), down('2', { ours: true })], shown),
  ).toBe('shown');
  expect(run([down('c')], shown)).toBe('off');
  expect(run([down('Shift', { shiftKey: true })], shown)).toBe('off');
});

test('only Cmd alone counts', () => {
  expect(run([down('Meta', { shiftKey: true }), time])).toBe('off');
  expect(run([down('Meta', { altKey: true }), time])).toBe('off');
  expect(run([down('Meta', { ctrlKey: true }), time])).toBe('off');
});

test('never stuck: the window lost the keyboard, or Cmd was let go somewhere else', () => {
  const shown = run([down('Meta'), time]);
  expect(run([{ type: 'lost' }], shown)).toBe('off');
  expect(run([{ type: 'lost' }, time], run([down('Meta')]))).toBe('off');
  // The release happened in another app: the next key comes without Cmd.
  expect(run([down('ArrowDown', { metaKey: false, ours: true })], shown)).toBe(
    'off',
  );
});
