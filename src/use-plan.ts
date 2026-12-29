import { useLayoutEffect, useRef, useState } from 'react';

import { layout, type Layout, type Size } from './pictures';

/** Above and below the pictures, as in Pictures.tsx. */
const MARGINS = 20 + 8;

/** What someone unfolded. It is scrolled to, the pictures don't get smaller for it. */
const folded = (element: HTMLElement) =>
  [...element.querySelectorAll<HTMLElement>('[data-folded]')].reduce(
    (sum, { offsetHeight }) => sum + offsetHeight,
    0,
  );

/** Works out the sizes from the room that everything else in the question leaves. The refs go on those parts. */
export function usePlan(sizes: Size[]) {
  const page = useRef<HTMLDivElement>(null);
  const above = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const below = useRef<HTMLDivElement>(null);
  const [plan, setPlan] = useState<Layout>();
  const key = sizes.map(s => `${s.width}x${s.height}`).join();

  useLayoutEffect(() => {
    const [ul, room, top, bottom] = [
      list.current,
      page.current,
      above.current,
      below.current,
    ];
    if (!ul || !room || !top || !bottom) return;
    const captions = [...ul.querySelectorAll('figcaption')];

    function measure() {
      if (!room || !top || !bottom) return;
      const { paddingLeft, paddingRight, overflowY } = getComputedStyle(room);
      // In one column the page itself scrolls and has no height of its own.
      const height =
        overflowY === 'visible'
          ? window.innerHeight * 0.7
          : room.clientHeight -
            top.offsetHeight -
            (bottom.offsetHeight - folded(bottom)) -
            MARGINS;
      const next = layout(sizes, {
        width:
          room.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight),
        height,
        caption: Math.max(0, ...captions.map(c => c.offsetHeight)),
        em: parseFloat(getComputedStyle(document.documentElement).fontSize),
      });
      setPlan(now =>
        JSON.stringify(now) === JSON.stringify(next) ? now : next,
      );
    }

    measure();
    const observer = new ResizeObserver(measure);
    for (const element of [room, top, bottom, ...captions])
      observer.observe(element);
    return () => observer.disconnect();
  }, [key]);

  return { plan, page, above, list, below };
}
