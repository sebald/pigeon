import { useEffect, useId, useLayoutEffect, useRef } from "react";

/** Hugeicons' hourglass, its two halves closed so that sand can be cut to them. */
const TOP = "M5.5 3V5.03039C5.5 6.27227 6.07682 7.4437 7.06116 8.20089L12 12L16.9388 8.20089C17.9232 7.44371 18.5 6.27227 18.5 5.03039V3";
const BOTTOM = "M5.5 21V18.9696C5.5 17.7277 6.07682 16.5563 7.06116 15.7991L12 12L16.9388 15.7991C17.9232 16.5563 18.5 17.7277 18.5 18.9696V21";

const TURN = 420;
const RUN = 700;
/** Coming back to Pigeon turns it at most this often. */
const REMIND_AFTER = 3 * 60_000;

/**
 * Empty, or with sand in it. It turns over once for every answer that is added,
 * when one comes back to Pigeon, and when one points at it. Then the sand runs
 * down to where it stays. In between it never moves.
 */
export function HourglassIcon({ className = "size-4", count = 0 }: { className?: string; count?: number }) {
  const id = useId();
  const glass = useRef<SVGGElement>(null);
  const above = useRef<SVGRectElement>(null);
  const below = useRef<SVGPathElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const before = useRef(count);
  const running = useRef<Animation[]>([]);
  const turnedAt = useRef(-Infinity);

  function turn() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (running.current.some((animation) => animation.playState === "running")) return;
    turnedAt.current = Date.now();
    const over = { duration: TURN, easing: "cubic-bezier(0.65, 0, 0.35, 1)" };
    const run = { duration: RUN, delay: TURN - 60, easing: "cubic-bezier(0.33, 0, 0.4, 1)", fill: "backwards" } as const;
    running.current = [
      glass.current!.animate([{ transform: "rotate(-180deg)" }, { transform: "rotate(-90deg) scale(0.9)" }, { transform: "none" }], over),
      above.current!.animate([{ transform: "translateY(-2.8px)" }, { transform: "none" }], run),
      below.current!.animate([{ transform: "translateY(5px)" }, { transform: "none" }], run),
    ];
  }

  useLayoutEffect(() => {
    const more = count > before.current;
    before.current = count;
    if (more) turn();
    return () => running.current.forEach((animation) => animation.cancel());
  }, [count]);

  const some = count > 0;
  useEffect(() => {
    if (!some) return;
    const target = svg.current!.closest("button") ?? svg.current!;
    let away = false;
    const onPoint = (event: Event) => {
      if ((event as PointerEvent).pointerType === "mouse") turn();
    };
    const onLeave = () => {
      away = true;
    };
    const onBack = () => {
      if (away && Date.now() - turnedAt.current >= REMIND_AFTER) turn();
      away = false;
    };
    target.addEventListener("pointerenter", onPoint);
    window.addEventListener("blur", onLeave);
    window.addEventListener("focus", onBack);
    return () => {
      target.removeEventListener("pointerenter", onPoint);
      window.removeEventListener("blur", onLeave);
      window.removeEventListener("focus", onBack);
    };
  }, [some]);

  return (
    <svg
      ref={svg}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      data-full={count > 0 || undefined}
      className={`hourglass shrink-0 ${className}`}
    >
      <defs>
        <clipPath id={`${id}top`}><path d={`${TOP}Z`} /></clipPath>
        <clipPath id={`${id}bottom`}><path d={`${BOTTOM}Z`} /></clipPath>
      </defs>
      <g ref={glass} className="hourglass-glass">
        <g fill="currentColor" stroke="none">
          <g clipPath={`url(#${id}top)`}><rect ref={above} className="sand-above" x="5" y="6.6" width="14" height="10" /></g>
          <g clipPath={`url(#${id}bottom)`}><path ref={below} className="sand-below" d="M6 22C6.6 19 9.4 17.3 12 17.3C14.6 17.3 17.4 19 18 22Z" /></g>
        </g>
        <path d="M4 3H20M4 21H20" />
        <path d={TOP} />
        <path d={BOTTOM} />
      </g>
    </svg>
  );
}
