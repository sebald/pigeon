import type { Question, Media, Option } from "./types.gen";

export type Size = { width: number; height: number };

/** One picture of a question, with the option it belongs to, if any. */
export type Shot = { media: Media; option: Option | null; label: string };

const names: Record<string, string> = { today: "Today", yes: "Yes", no: "No", comments: "Comments", show: "Show" };

export function shots(question: Question): Shot[] {
  const loose = question.media.map((media, i) => ({
    media,
    option: null,
    label: question.media.length > 1 ? `Picture ${i + 1}` : "Picture",
  }));
  const ofOptions = question.options.flatMap((option) =>
    option.media ? [{ media: option.media, option, label: names[option.id] ?? option.id }] : [],
  );
  return [...loose, ...ofOptions];
}

/** Videos have their own controls and stay in the question. */
export const fullSizeShots = (question: Question) => shots(question).filter((shot) => shot.media.kind === "image");

/** What full size starts with: the recommended picture. -1 if there is none at all. */
export function firstShot(question: Question): number {
  const list = fullSizeShots(question);
  const recommended = list.findIndex((shot) => shot.option && shot.option.id === question.recommend?.option);
  return recommended >= 0 ? recommended : list.length > 0 ? 0 : -1;
}

/** Small enough to be drawn pixel by pixel. Is only enlarged by whole numbers. */
export const isPixelArt = (size: Size) => size.width <= 256 && size.height <= 256;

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
};

/**
 * Pictures as large as the space allows: tall ones side by side, wide ones two
 * per row. `caption` is the height of what stands under a picture, `em` the
 * text size, so that the smallest sizes grow with the text.
 */
export function layout(pictures: Size[], space: Size & { caption: number; em: number }): Layout {
  const count = pictures.length;
  const { width, em } = space;
  const wide = pictures.reduce((sum, p) => sum + p.width / p.height, 0) / count > 1.2;
  const smallest = Math.min(width, (wide ? 15 : 10) * em);
  const fitting = Math.max(1, Math.floor((width + GAP.x) / (smallest + GAP.x)));
  const columns = Math.min(count, wide ? 2 : count, fitting);
  const rows = Math.ceil(count / columns);
  const column = (width - (columns - 1) * GAP.x) / columns;
  const room = (space.height - (rows - 1) * GAP.y) / rows - space.caption;

  const pixels = pictures.every(isPixelArt);
  const pad = pixels ? PAD * 2 : 0;
  let sizes: Size[];
  if (pixels) {
    const byWidth = Math.min(...pictures.map((p) => Math.floor(column / p.width)));
    const byHeight = Math.min(...pictures.map((p) => Math.floor((room - pad) / p.height)));
    // Not smaller than twice, then the question scrolls instead.
    const scale = Math.max(1, Math.min(byWidth, Math.max(2, byHeight)));
    sizes = pictures.map((p) => ({ width: p.width * scale, height: p.height * scale }));
  } else {
    const tallest = Math.max(room, 10 * em);
    sizes = pictures.map((p) => {
      const scale = Math.min(1, column / p.width, tallest / p.height);
      return { width: p.width * scale, height: p.height * scale };
    });
  }

  const widest = Math.max(...sizes.map((s) => s.width));
  const used = Math.min(column, Math.max(widest + pad, (wide ? 15 : 21) * em));
  return {
    columns,
    width: used * columns + GAP.x * (columns - 1),
    box: Math.max(...sizes.map((s) => s.height)) + pad,
    sizes,
  };
}
