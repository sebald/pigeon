import { isPixelArt, type Size } from './pictures';

/**
 * What the full-size view looks at. `scale` is screen pixels per picture pixel,
 * null means "fits the window". `x` and `y` are the spot in the middle, as a
 * share of the picture, so the same spot stays there when the picture changes.
 */
export type Zoom = { scale: number | null; x: number; y: number };
export type Point = { x: number; y: number };

export const fitted: Zoom = { scale: null, x: 0.5, y: 0.5 };

const STEPS = [0.1, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8];
const LARGEST = { photo: 8, pixels: 32 };

/** Pictures are never enlarged on their own, except pixel art by whole numbers. */
export function fitScale(picture: Size, stage: Size): number {
  const scale = Math.min(
    stage.width / picture.width,
    stage.height / picture.height,
  );
  return isPixelArt(picture)
    ? Math.max(1, Math.floor(scale))
    : Math.min(1, scale);
}

function limited(scale: number, picture: Size, stage: Size): number {
  const largest = isPixelArt(picture) ? LARGEST.pixels : LARGEST.photo;
  return Math.min(
    largest,
    Math.max(Math.min(1, fitScale(picture, stage)), scale),
  );
}

export function shownScale(zoom: Zoom, picture: Size, stage: Size): number {
  if (zoom.scale === null) return fitScale(picture, stage);
  const scale = limited(zoom.scale, picture, stage);
  return isPixelArt(picture) ? Math.round(scale) : scale;
}

/** The middle, held back so that no empty edge shows while there is more to see. */
function held(middle: number, length: number, room: number): number {
  if (length <= room) return 0.5;
  const half = room / 2 / length;
  return Math.min(1 - half, Math.max(half, middle));
}

function keepInside(zoom: Zoom, picture: Size, stage: Size): Zoom {
  const scale = shownScale(zoom, picture, stage);
  return {
    ...zoom,
    x: held(zoom.x, picture.width * scale, stage.width),
    y: held(zoom.y, picture.height * scale, stage.height),
  };
}

/** Where to draw the picture. */
export function place(zoom: Zoom, picture: Size, stage: Size) {
  const { x, y } = keepInside(zoom, picture, stage);
  const scale = shownScale(zoom, picture, stage);
  const width = picture.width * scale;
  const height = picture.height * scale;
  return {
    scale,
    width,
    height,
    left: Math.round(stage.width / 2 - x * width),
    top: Math.round(stage.height / 2 - y * height),
    movable: width > stage.width + 0.5 || height > stage.height + 0.5,
  };
}

/** `point` is measured from the top left of the stage and stays where it is. */
export function zoomTo(
  zoom: Zoom,
  scale: number,
  picture: Size,
  stage: Size,
  point?: Point,
): Zoom {
  const at = point ?? { x: stage.width / 2, y: stage.height / 2 };
  const now = place(zoom, picture, stage);
  const spot = {
    x: (at.x - now.left) / now.width,
    y: (at.y - now.top) / now.height,
  };
  const next: Zoom = { ...zoom, scale: limited(scale, picture, stage) };
  const shown = shownScale(next, picture, stage);
  return keepInside(
    {
      ...next,
      x: spot.x + (stage.width / 2 - at.x) / (picture.width * shown),
      y: spot.y + (stage.height / 2 - at.y) / (picture.height * shown),
    },
    picture,
    stage,
  );
}

/** Pinching: `factor` 1.1 is ten percent larger. */
export function zoomBy(
  zoom: Zoom,
  factor: number,
  picture: Size,
  stage: Size,
  point?: Point,
): Zoom {
  const scale = zoom.scale ?? fitScale(picture, stage);
  return zoomTo(zoom, scale * factor, picture, stage, point);
}

/** The buttons: one step in or out. */
export function zoomStep(
  zoom: Zoom,
  direction: 1 | -1,
  picture: Size,
  stage: Size,
): Zoom {
  const now = shownScale(zoom, picture, stage);
  if (isPixelArt(picture)) return zoomTo(zoom, now + direction, picture, stage);
  const next =
    direction > 0
      ? STEPS.find(step => step > now + 0.001)
      : STEPS.findLast(step => step < now - 0.001);
  return zoomTo(zoom, next ?? now, picture, stage);
}

/** Moves the picture by px, like dragging it. */
export function move(
  zoom: Zoom,
  dx: number,
  dy: number,
  picture: Size,
  stage: Size,
): Zoom {
  const scale = shownScale(zoom, picture, stage);
  const { x, y } = keepInside(zoom, picture, stage);
  return keepInside(
    {
      ...zoom,
      x: x - dx / (picture.width * scale),
      y: y - dy / (picture.height * scale),
    },
    picture,
    stage,
  );
}
