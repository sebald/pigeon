import { textsOf } from './texts';
import type { Question, Media, Option } from './types.gen';

export type Size = { width: number; height: number };

/** One picture or video of a question, with the option it belongs to, if any. */
export type Shot = { media: Media; option: Option | null; label: string };

const names: Record<string, string> = {
  today: 'Today',
  yes: 'Yes',
  no: 'No',
  comments: 'Comments',
  show: 'Show',
};

export function shots(question: Question): Shot[] {
  const loose = question.media.map((media, i) => {
    const alike = question.media.filter(({ kind }) => kind === media.kind);
    const name = media.kind === 'video' ? 'Video' : 'Picture';
    return {
      media,
      option: null,
      label:
        alike.length > 1
          ? `${name} ${question.media.slice(0, i + 1).filter(({ kind }) => kind === media.kind).length}`
          : name,
    };
  });
  const ofOptions = question.options.flatMap(option =>
    option.media
      ? [{ media: option.media, option, label: names[option.id] ?? option.id }]
      : [],
  );
  return [...loose, ...ofOptions];
}

/** What full size goes through: the texts to choose from, or else the pictures. A question never has both. `View.shot` counts in here. */
export function largeOnes(
  question: Question,
): Pick<Shot, 'option' | 'label'>[] {
  const texts = textsOf(question);
  return texts.length > 0
    ? texts.map(option => ({ option, label: names[option.id] ?? option.id }))
    : shots(question);
}

/** What full size starts with: the text that is being read, or else the recommended one. -1 if there is none at all. */
export function firstShot(
  question: Question,
  list = largeOnes(question),
  wanted = question.recommend?.option,
): number {
  const first = list.findIndex(
    shot => shot.option && shot.option.id === wanted,
  );
  return first >= 0 ? first : list.length > 0 ? 0 : -1;
}

/** Small enough to be drawn pixel by pixel. Is only enlarged by whole numbers. */
export const isPixelArt = (size: Size) =>
  size.width <= 256 && size.height <= 256;

export const GAP = { x: 20, y: 14 };
/** Space around pixel art inside its grey area. */
const PAD = 8;

export type Layout = {
  columns: number;
  /** Width of the whole grid. */
  width: number;
  /** Height of the area behind each picture, the same for all. */
  box: number;
  sizes: Size[];
  /** The answers stand beside the words under the pictures. If not, below them. The same for all, so that they stay in line. */
  beside: boolean;
};

/** How wide a tile is at least and at most, in text sizes. A single picture may take all the room. */
const TILE = { wide: 13, tall: 10, most: 40 };
/** From this width on, words and an answer fit beside each other. */
const BESIDE = 20;
/** What stands under a picture, for choosing the columns. Not the real height, that one depends on the columns. */
const CAPTION = 4;
/** A picture is at least this high, in text sizes. Below it several rows scroll instead of all being seen at once. */
const LOWEST = 9.5;
/** A second row has to make the pictures this much larger. */
const WORTH_IT = 1.25;

type Space = Size & { caption: number; em: number };

/**
 * Pictures as large as the space allows, to be compared at one glance: all in
 * one row if the tiles don't get too narrow. More rows only if none of them has
 * a hole and the pictures get a lot larger, or if one row doesn't fit.
 * `caption` is the height of what stands under a picture, `em` the text size,
 * so that the smallest sizes grow with the text.
 */
export function layout(pictures: Size[], space: Space): Layout {
  const count = pictures.length;
  const smallest = Math.min(
    space.width,
    (isWide(pictures) ? TILE.wide : TILE.tall) * space.em,
  );
  const fitting = Math.max(
    1,
    Math.floor((space.width + GAP.x) / (smallest + GAP.x)),
  );
  // As few rows as fit, and those equally full: five are three and two, not four and one.
  let columns = Math.ceil(count / Math.ceil(count / fitting));

  const planned = { ...space, caption: CAPTION * space.em };
  const seen = (columns: number) => {
    const { sizes, box } = arrange(pictures, planned, columns);
    const rows = Math.ceil(count / columns);
    return {
      width: Math.min(...sizes.map(s => s.width)),
      fits:
        rows * (box + planned.caption) + (rows - 1) * GAP.y <= space.height + 1,
    };
  };
  let width = seen(columns).width;
  for (let fewer = columns - 1; fewer > 1; fewer--) {
    if (count % fewer > 0) continue;
    const next = seen(fewer);
    if (next.fits && next.width >= width * WORTH_IT)
      [columns, width] = [fewer, next.width];
  }
  return arrange(pictures, space, columns);
}

const isWide = (pictures: Size[]) =>
  pictures.reduce((sum, p) => sum + p.width / p.height, 0) / pictures.length >
  1.2;

function arrange(
  pictures: Size[],
  { width, height, caption, em }: Space,
  columns: number,
): Layout {
  const rows = Math.ceil(pictures.length / columns);
  const share = (width - (columns - 1) * GAP.x) / columns;
  const column = pictures.length > 1 ? Math.min(share, TILE.most * em) : share;
  const room = (height - (rows - 1) * GAP.y) / rows - caption;

  const pixels = pictures.every(isPixelArt);
  const pad = pixels ? PAD * 2 : 0;
  let sizes: Size[];
  if (pixels) {
    const byWidth = Math.min(
      ...pictures.map(p => Math.floor(column / p.width)),
    );
    const byHeight = Math.min(
      ...pictures.map(p => Math.floor((room - pad) / p.height)),
    );
    // Not smaller than twice, then the question scrolls instead.
    const scale = Math.max(1, Math.min(byWidth, Math.max(2, byHeight)));
    sizes = pictures.map(p => ({
      width: p.width * scale,
      height: p.height * scale,
    }));
  } else {
    // If one has to scroll for the next row anyway, they fill their column instead of staying small.
    const scrolls = rows > 1 && room < LOWEST * em;
    const tallest = Math.max(scrolls ? height - caption : room, LOWEST * em);
    sizes = pictures.map(p => {
      const scale = Math.min(1, column / p.width, tallest / p.height);
      return { width: p.width * scale, height: p.height * scale };
    });
  }

  const widest = Math.max(...sizes.map(s => s.width));
  const used = Math.min(
    column,
    Math.max(widest + pad, (isWide(pictures) ? TILE.wide : 21) * em),
  );
  return {
    columns,
    width: used * columns + GAP.x * (columns - 1),
    box: Math.max(...sizes.map(s => s.height)) + pad,
    sizes,
    beside: used >= BESIDE * em,
  };
}
