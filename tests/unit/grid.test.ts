import { expect, test } from 'vitest';

import { neighbour, type Box, type Direction } from '../../src/grid';

const box = (left: number, top: number, width = 100, height = 60): Box => ({
  left,
  top,
  width,
  height,
});
const walk = (boxes: Box[], from: number, path: Direction[]) =>
  path.reduce<number | null>(
    (at, direction) => (at === null ? null : neighbour(boxes, at, direction)),
    from,
  );

test('two by two: all four directions, and nothing past the edges', () => {
  const grid = [box(0, 0), box(120, 0), box(0, 100), box(120, 100)];
  expect(walk(grid, 0, ['right'])).toBe(1);
  expect(walk(grid, 0, ['down'])).toBe(2);
  expect(walk(grid, 0, ['down', 'right'])).toBe(3);
  expect(walk(grid, 3, ['up'])).toBe(1);
  expect(walk(grid, 3, ['left'])).toBe(2);
  expect(walk(grid, 1, ['right'])).toBeNull();
  expect(walk(grid, 2, ['left'])).toBeNull();
  expect(walk(grid, 0, ['up'])).toBeNull();
  expect(walk(grid, 3, ['down'])).toBeNull();
});

test('a row: only left and right', () => {
  const row = [box(0, 0), box(120, 0), box(240, 0)];
  expect(walk(row, 0, ['right', 'right'])).toBe(2);
  expect(walk(row, 1, ['down'])).toBeNull();
  expect(walk(row, 1, ['up'])).toBeNull();
});

test('one column: only up and down', () => {
  const column = [box(0, 0), box(0, 100), box(0, 200)];
  expect(walk(column, 0, ['down', 'down'])).toBe(2);
  expect(walk(column, 1, ['right'])).toBeNull();
});

test('down goes to the next row, there to the one that is closest', () => {
  // Three in a row, two buttons of different width below.
  const boxes = [
    box(0, 0),
    box(120, 0),
    box(240, 0),
    box(0, 100, 150, 32),
    box(160, 100, 90, 32),
    box(0, 140, 90, 32),
  ];
  expect(walk(boxes, 0, ['down'])).toBe(3);
  expect(walk(boxes, 2, ['down'])).toBe(4);
  expect(walk(boxes, 4, ['down'])).toBe(5);
  expect(walk(boxes, 5, ['up'])).toBe(3);
});

test('pictures of different height still are one row', () => {
  const row = [box(0, 0, 100, 200), box(120, 0, 100, 204)];
  expect(walk(row, 0, ['right'])).toBe(1);
  expect(walk(row, 0, ['down'])).toBeNull();
});
