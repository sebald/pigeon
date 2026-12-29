import { useLayoutEffect, useState, type RefObject } from 'react';

import { columnsFor } from './texts';

/** `height`: of a text in its tile, at most. */
export type TextPlan = { columns: number; height: number };

/** Lower than this a tile says nothing, then the question scrolls instead. In text sizes. */
const LOWEST = 8;
/** Above and below the tiles, as in Texts.tsx, and between two rows of them. */
const MARGINS = 20 + 8;
const BETWEEN = 16;

type Refs = Record<
  'page' | 'above' | 'list' | 'below',
  RefObject<HTMLElement | null>
>;

/** The room for the texts: what everything else in the question leaves. */
export function useTextPlan(
  { page, above, list, below }: Refs,
  count: number,
): TextPlan | undefined {
  const [plan, setPlan] = useState<TextPlan>();

  useLayoutEffect(() => {
    const [room, top, ul, bottom] = [
      page.current,
      above.current,
      list.current,
      below.current,
    ];
    if (!room || !top || !ul || !bottom) return;
    const captions = [...ul.querySelectorAll<HTMLElement>('[data-caption]')];

    function measure() {
      if (!room || !top || !ul || !bottom) return;
      const em = parseFloat(
        getComputedStyle(document.documentElement).fontSize,
      );
      const { paddingLeft, paddingRight, overflowY } = getComputedStyle(room);
      const columns = columnsFor(
        count,
        room.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight),
        em,
      );
      const rows = Math.ceil(count / columns);
      // In one column the page itself scrolls and has no height of its own.
      const free =
        overflowY === 'visible'
          ? window.innerHeight * 0.6 * rows
          : room.clientHeight -
            top.offsetHeight -
            bottom.offsetHeight -
            MARGINS;
      const caption = Math.max(0, ...captions.map(c => c.offsetHeight));
      const height = Math.max(
        LOWEST * em,
        Math.floor((free - (rows - 1) * BETWEEN) / rows - caption),
      );
      setPlan(now =>
        now?.columns === columns && now.height === height
          ? now
          : { columns, height },
      );
    }

    measure();
    const observer = new ResizeObserver(measure);
    for (const element of [room, top, bottom, ...captions])
      observer.observe(element);
    return () => observer.disconnect();
  }, [count]);

  return plan;
}
