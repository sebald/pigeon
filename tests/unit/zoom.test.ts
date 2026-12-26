import { expect, test } from "vitest";
import { layout } from "../../src/pictures";
import { fitScale, fitted, move, place, zoomBy, zoomStep, zoomTo } from "../../src/zoom";

const stage = { width: 1440, height: 842 };
const photo = { width: 1440, height: 684 };
const pip = { width: 78, height: 119 };

test("fits the window: photos are never enlarged, pixel art by whole numbers", () => {
  expect(fitScale(photo, stage)).toBe(1);
  expect(fitScale({ width: 2880, height: 1368 }, stage)).toBe(0.5);
  expect(fitScale(pip, stage)).toBe(7);
});

test("the buttons go step by step, and out not further than the whole picture", () => {
  const larger = zoomStep(fitted, 1, photo, stage);
  expect(place(larger, photo, stage).scale).toBe(1.5);
  expect(place(zoomStep(zoomStep(larger, -1, photo, stage), -1, photo, stage), photo, stage).scale).toBe(1);
  expect(place(zoomStep(fitted, 1, pip, stage), pip, stage).scale).toBe(8);
});

test("pinching keeps the spot under the pointer, and pixel art whole", () => {
  const point = { x: 300, y: 500 };
  const before = place(fitted, photo, stage);
  const after = place(zoomBy(fitted, 2, photo, stage, point), photo, stage);
  const spot = (at: typeof before) => (point.x - at.left) / at.width;
  expect(spot(after)).toBeCloseTo(spot(before), 2);

  let zoom = fitted;
  for (let i = 0; i < 5; i++) {
    zoom = zoomBy(zoom, 1.03, pip, stage, point);
    expect(Number.isInteger(place(zoom, pip, stage).scale)).toBe(true);
  }
  expect(place(zoom, pip, stage).scale).toBe(8);
});

test("moving stops at the edges", () => {
  const large = zoomTo(fitted, 2, photo, stage);
  const corner = place(move(large, 99999, 99999, photo, stage), photo, stage);
  expect([corner.left, corner.top]).toEqual([0, 0]);
  expect(place(move(fitted, 500, 500, photo, stage), photo, stage)).toEqual(place(fitted, photo, stage));
});

test("the same zoom shows the same spot of another picture", () => {
  const zoom = move(zoomTo(fitted, 3, photo, stage), -200, 150, photo, stage);
  expect(place(zoom, { ...photo }, stage)).toEqual(place(zoom, photo, stage));
});

test("the question: three tall ones side by side four times as large, wide ones two per row, all in view", () => {
  const space = { width: 1044, height: 560, caption: 42, em: 16 };
  expect(layout([pip, pip, pip], space)).toMatchObject({ columns: 3, box: 119 * 4 + 16 });
  expect(layout([pip, pip, pip], { ...space, height: 460 })).toMatchObject({ box: 119 * 3 + 16 });

  const wide = layout([photo, photo, photo, photo], { ...space, height: 500 });
  expect(wide.columns).toBe(2);
  expect(2 * (wide.box + 42) + 14).toBeLessThanOrEqual(500.01);
  expect(layout([photo, photo], { ...space, width: 280 }).columns).toBe(1);
});
