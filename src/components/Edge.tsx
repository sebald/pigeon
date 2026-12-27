import { useLayoutEffect, useRef } from "react";
import { clamp } from "../spring";

/** px. It is all there once this much is hidden, so it comes and goes with the scrolling itself. */
const FULL = 24;

/**
 * Where one can scroll on, what is there gets blurred and fades. The first and
 * the last child of whatever scrolls. Where it doesn't scroll itself (one
 * column), it stays at the edge of the window. The look: .edge in app.css.
 */
export function Edge({ side, className = "" }: { side: "top" | "bottom"; className?: string }) {
  const edge = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const element = edge.current!;
    const box = element.parentElement!;
    function measure() {
      const { top, bottom } = box.getBoundingClientRect();
      const { overflowY, paddingTop, paddingBottom, paddingLeft, paddingRight } = getComputedStyle(box);
      const itself = overflowY !== "visible";
      const hidden = itself
        ? side === "top" ? box.scrollTop : box.scrollHeight - box.clientHeight - box.scrollTop
        : side === "top" ? -top : bottom - innerHeight;
      // Sticky things stop at the padding, but the edge is outside of it.
      element.style[side] = itself ? `-${side === "top" ? paddingTop : paddingBottom}` : "";
      element.style.marginLeft = `-${paddingLeft}`;
      element.style.marginRight = `-${paddingRight}`;
      element.style.setProperty("--there", String(clamp(hidden / FULL)));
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
    box.addEventListener("scroll", measure, options);
    window.addEventListener("scroll", measure, options);
    window.addEventListener("resize", measure, options);
    return () => {
      stop.abort();
      sizes.disconnect();
      children.disconnect();
    };
  }, [side]);

  return <span ref={edge} aria-hidden data-edge={side} className={`edge ${className}`} />;
}
