import { useLayoutEffect, useRef } from 'react';

import { clamp } from '../spring';

/** px. It is all there once this much is hidden, so it comes and goes with the scrolling itself. */
const FULL = 16;

/**
 * Where one can scroll on, what is there fades and then blurs. The first and
 * the last child of whatever scrolls. Where it doesn't scroll itself (one
 * column), it stays at the edge of the window. Below a header that stays, it starts there. The look: .edge in app.css.
 */
export function Edge({
  side,
  className = '',
}: {
  side: 'top' | 'bottom';
  className?: string;
}) {
  const edge = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const element = edge.current!;
    const box = element.parentElement!;
    function measure() {
      const { top, bottom } = box.getBoundingClientRect();
      const {
        overflowY,
        paddingTop,
        paddingBottom,
        paddingLeft,
        paddingRight,
      } = getComputedStyle(box);
      const itself = overflowY !== 'visible';
      const hidden = itself
        ? side === 'top'
          ? box.scrollTop
          : box.scrollHeight - box.clientHeight - box.scrollTop
        : side === 'top'
          ? -top
          : bottom - innerHeight;
      // Sticky things stop at the padding, but the edge is outside of it.
      const header =
        side === 'top'
          ? box.querySelector<HTMLElement>(':scope > [data-slot=dialog-header]')
          : null;
      const below =
        header && getComputedStyle(header).position === 'sticky'
          ? header.offsetHeight
          : 0;
      element.style[side] = itself
        ? `calc(${below}px - ${side === 'top' ? paddingTop : paddingBottom})`
        : '';
      element.style.marginLeft = `-${paddingLeft}`;
      element.style.marginRight = `-${paddingRight}`;
      const there = clamp(hidden / FULL);
      element.style.setProperty('--there', String(there));
      // A blur costs something even when it isn't seen.
      element.toggleAttribute('data-away', there === 0);
    }
    measure();
    const sizes = new ResizeObserver(measure);
    const watch = () => {
      for (const child of [box, ...box.children]) sizes.observe(child);
      measure();
    };
    watch();
    const children = new MutationObserver(watch);
    children.observe(box, { childList: true });
    const stop = new AbortController();
    const options = { passive: true, signal: stop.signal };
    box.addEventListener('scroll', measure, options);
    window.addEventListener('scroll', measure, options);
    window.addEventListener('resize', measure, options);
    return () => {
      stop.abort();
      sizes.disconnect();
      children.disconnect();
    };
  }, [side]);

  return (
    <span
      ref={edge}
      aria-hidden
      data-edge={side}
      className={`edge ${className}`}
    >
      {/* Four blurs, each stronger than the one before, and the fade. */}
      <span />
      <span />
      <span />
      <span />
      <span />
    </span>
  );
}
