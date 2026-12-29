export type Direction = 'left' | 'right' | 'up' | 'down';
export type Box = { left: number; top: number; width: number; height: number };

const middle = (box: Box) => box.left + box.width / 2;

/** Overlapping up and down by more than half of the lower one. */
function sameRow(a: Box, b: Box): boolean {
  const shared =
    Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top);
  return shared > Math.min(a.height, b.height) / 2;
}

const closest = (
  list: number[],
  distance: (i: number) => number,
): number | null =>
  list.length === 0
    ? null
    : list.reduce((best, i) => (distance(i) < distance(best) ? i : best));

/** The next one the way they lie on the screen. null if there is none in that direction. */
export function neighbour(
  boxes: Box[],
  from: number,
  direction: Direction,
): number | null {
  const start = boxes[from];
  if (!start) return null;
  const others = [...boxes.keys()].filter(i => i !== from);
  const box = (i: number) => boxes[i]!;

  if (direction === 'left' || direction === 'right') {
    const sign = direction === 'right' ? 1 : -1;
    const beside = others.filter(
      i => sameRow(start, box(i)) && (box(i).left - start.left) * sign > 0,
    );
    return closest(beside, i => Math.abs(middle(box(i)) - middle(start)));
  }

  const sign = direction === 'down' ? 1 : -1;
  const beyond = others.filter(
    i => !sameRow(start, box(i)) && (box(i).top - start.top) * sign > 0,
  );
  const next = closest(beyond, i => Math.abs(box(i).top - start.top));
  if (next === null) return null;
  const row = beyond.filter(i => sameRow(box(next), box(i)));
  return closest(row, i => Math.abs(middle(box(i)) - middle(start)));
}
