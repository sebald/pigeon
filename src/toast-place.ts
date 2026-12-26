type Box = { left: number; top: number; right: number; bottom: number };

type Room = {
  window: { width: number; height: number };
  /** All toasts together. */
  stack: { width: number; height: number; right: number };
  /** Where the note field and the buttons begin. */
  footer: number | null;
  focused: Box | null;
};

const EDGE = 24;
/** Room for the line around what has the focus. */
const LINE = 10;

/** How far above the lower edge of the window the toasts sit, so that they never cover what has the focus. */
export function liftOf({ window, stack, footer, focused }: Room): number {
  const fits = (lift: number) => lift >= 0 && window.height - lift - stack.height >= 0;
  const aboveFooter = footer !== null && footer < window.height ? window.height - footer : EDGE;
  const usual = fits(aboveFooter) ? aboveFooter : EDGE;
  if (!focused) return usual;

  const covers = (lift: number) =>
    focused.right + LINE > window.width - stack.right - stack.width &&
    focused.left - LINE < window.width - stack.right &&
    focused.bottom + LINE > window.height - lift - stack.height &&
    focused.top - LINE < window.height - lift;
  if (!covers(usual)) return usual;
  const above = window.height - focused.top + LINE;
  const below = window.height - focused.bottom - LINE - stack.height;
  return [above, below].find((lift) => fits(lift) && !covers(lift)) ?? usual;
}
