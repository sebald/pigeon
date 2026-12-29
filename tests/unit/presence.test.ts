import { expect, test } from 'vitest';

import { begin, gone, merge } from '../../src/presence';

const key = (n: number) => n;
const look = (shown: ReturnType<typeof begin<number>>) =>
  shown.map(
    s => `${s.key}${s.leaving ? ' leaving' : ''}${s.arrived ? ' new' : ''}`,
  );

test('what is there at first just is there', () => {
  expect(look(begin([1, 2], key))).toEqual(['1', '2']);
});

test('what leaves stays at its place until it is gone, also several at once', () => {
  let shown = merge(begin([1, 2, 3, 4], key), [1, 3, 4], key);
  shown = merge(shown, [1, 4], key);
  expect(look(shown)).toEqual(['1', '2 leaving', '3 leaving', '4']);
  expect(look(gone(shown, 2))).toEqual(['1', '3 leaving', '4']);
});

test('the first one leaves at the top', () => {
  expect(look(merge(begin([1, 2], key), [2], key))).toEqual(['1 leaving', '2']);
});

test("coming back while leaving is the same one, and it isn't taken away afterwards", () => {
  const leaving = merge(begin([1, 2, 3], key), [1, 3], key);
  const back = merge(leaving, [1, 2, 3], key);
  expect(look(back)).toEqual(['1', '2', '3']);
  expect(look(gone(back, 2))).toEqual(['1', '2', '3']);
});

test('coming back after it was gone counts as arriving', () => {
  const without = gone(merge(begin([1, 2], key), [1], key), 2);
  expect(look(merge(without, [1, 2], key))).toEqual(['1', '2 new']);
});

test('reading the inbox again in the middle changes nothing', () => {
  const leaving = merge(begin([1, 2, 3], key), [1, 3], key);
  expect(look(merge(leaving, [1, 3], key))).toEqual(['1', '2 leaving', '3']);
  expect(look(merge(leaving, [9, 1, 3], key))).toEqual([
    '9 new',
    '1',
    '2 leaving',
    '3',
  ]);
});
