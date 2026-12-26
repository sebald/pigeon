import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { usePigeon } from "../context";
import { focusTitle } from "../focus";
import { ariaKeys, caps, whereOf } from "../keys";
import { isPixelArt } from "../pictures";
import { useLeaving, usePresence, type Shown } from "../presence";
import { lastPart, lastSent, type Toast } from "../state";
import { liftOf } from "../toast-place";
import { Key } from "./Key";
import { Check } from "./Rows";

const idOf = (toast: Toast) => toast.id;

/** Behind the front one so many can still be seen. */
const BEHIND = 2;
const GAP = 8;

/** What was just sent and can be taken back, and other short messages. The time runs in the state, nothing here pauses it. */
export function Toaster() {
  const { state } = usePigeon();
  const [shown, onGone] = usePresence(state.toasts, idOf);
  const list = useRef<HTMLUListElement>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const there = shown.filter((toast) => !toast.leaving);
  const open = (hovered || focused) && there.length > 1;
  usePlace(list, there.length > 0, open);
  const heights = useHeights(list, there.map((toast) => toast.key).join());

  // From the front to the back.
  const order = there.map((toast) => toast.key).reverse();
  const height = (key: number | undefined) => (key !== undefined && heights[key]) || 0;
  const above = (i: number) => order.slice(0, i).reduce((sum, key) => sum + height(key) + GAP, 0);
  const front = height(order[0]);
  const last = Math.min(order.length - 1, BEHIND);

  return (
    <ul
      ref={list}
      role="list"
      aria-label="Just now"
      data-open={open || undefined}
      className={`toasts fixed right-10 bottom-0 z-30 grid w-95 max-w-[calc(100vw-5rem)] items-end small:right-5 small:max-w-[calc(100vw-2.5rem)] ${there.length > 0 ? "" : "pointer-events-none"}`}
      style={{ height: open ? above(order.length) - GAP : front && `calc(${front}px + ${last * 0.75}rem)` }}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      {shown.map((toast) => {
        const i = Math.max(0, order.indexOf(toast.key));
        return (
          <Row
            key={toast.key}
            shown={toast}
            newest={toast.key === lastSent(state)?.id && lastPart(state) === null}
            onGone={onGone}
            behind={i > 0 && !open}
            hidden={i > BEHIND && !open}
            style={{ "--i": Math.min(i, BEHIND), "--above": `${above(i)}px`, "--front": front ? `${front}px` : undefined }}
          />
        );
      })}
    </ul>
  );
}

type RowProps = {
  shown: Shown<Toast>;
  newest: boolean;
  onGone: (key: number) => void;
  /** Tucked in: only its edge is seen. */
  behind: boolean;
  hidden: boolean;
  style: Record<`--${string}`, string | number | undefined>;
};

function Row({ shown, newest, onGone, behind, hidden, style }: RowProps) {
  const { pigeon, state, picture } = usePigeon();
  const { settings } = state;
  const { item: toast, leaving } = shown;
  const ref = useLeaving<HTMLLIElement>(shown.key, leaving, onGone);
  const text = `toast-${toast.id}`;

  // Its time is over while Undo has the focus.
  useLayoutEffect(() => {
    if (leaving && ref.current?.contains(document.activeElement)) focusTitle();
  }, [leaving, ref]);

  return (
    <li
      ref={ref}
      inert={leaving}
      data-toast={toast.kind === "sent" ? toast.thread.number : undefined}
      data-leaving={leaving || undefined}
      data-behind={behind || undefined}
      data-hidden={hidden || undefined}
      data-arrived
      className="toast rounded-field"
      style={style}
    >
      <div data-toast-content className="flex w-full flex-wrap items-center gap-x-3 gap-y-1.5 self-center py-2 pr-2.5 pl-3.5">
        {toast.kind === "sent" &&
          (toast.picture ? (
            <img
              src={picture(toast.picture.path)}
              alt=""
              className={`-ml-1.5 size-11 rounded-[10px] bg-muted object-cover object-top ${isPixelArt(toast.picture) ? "[image-rendering:pixelated]" : ""}`}
            />
          ) : (
            <Check className="size-4 text-answered" />
          ))}
        <p id={text} className="min-h-8 min-w-0 flex-1 content-center pr-1 leading-[1.35]">
          <span className="font-semibold">{toast.text}</span>
          {toast.kind === "sent" && <span className="block text-small text-muted-foreground">You can take it back</span>}
        </p>
        {toast.kind === "sent" && (
          <Button
            className="bg-toast-button"
            aria-describedby={text}
            aria-keyshortcuts={newest ? ariaKeys("undo", settings) : undefined}
            onClick={() => pigeon.undo(toast.thread.number)}
          >
            Undo
            {newest && <Key caps={caps("undo", settings)} where={whereOf("undo")} />}
          </Button>
        )}
      </div>
    </li>
  );
}

/** How tall each toast is when nothing cuts it off. */
function useHeights(list: RefObject<HTMLUListElement | null>, keys: string) {
  const [heights, setHeights] = useState<Record<number, number>>({});
  useLayoutEffect(() => {
    const contents = [...(list.current?.querySelectorAll<HTMLElement>("li:not([data-leaving]) > [data-toast-content]") ?? [])];
    const names = keys.split(",").map(Number);
    const measure = () => setHeights(Object.fromEntries(contents.map((content, i) => [names[i], content.offsetHeight])));
    measure();
    const observer = new ResizeObserver(measure);
    for (const content of contents) observer.observe(content);
    return () => observer.disconnect();
  }, [list, keys]);
  return heights;
}

/** Above the note field, and out of the way of whatever has the focus. */
function usePlace(list: RefObject<HTMLUListElement | null>, any: boolean, open: boolean) {
  const before = useRef(false);

  useLayoutEffect(() => {
    const ul = list.current;
    // The last one leaves from where it is.
    if (!ul || !any) {
      before.current = false;
      return;
    }
    const place = () => {
      const { activeElement } = document;
      const focused = activeElement?.closest("[data-note]") ?? activeElement;
      const watched = focused && focused !== document.body && !ul.contains(focused);
      const lift = liftOf({
        window: { width: document.documentElement.clientWidth, height: window.innerHeight },
        stack: { width: ul.offsetWidth, height: ul.offsetHeight, right: parseFloat(getComputedStyle(ul).right) },
        footer: document.querySelector("[data-footer]")?.getBoundingClientRect().top ?? null,
        focused: watched ? focused.getBoundingClientRect() : null,
      });
      ul.style.translate = `0 ${-Math.round(lift)}px`;
    };
    // It would run away from the pointer.
    if (open) return;
    // The first one appears at its place, only later ones move there.
    ul.toggleAttribute("data-still", !before.current);
    before.current = true;
    place();

    const stop = new AbortController();
    const options = { capture: true, passive: true, signal: stop.signal };
    document.addEventListener("focusin", place, options);
    document.addEventListener("scroll", place, options);
    const observer = new ResizeObserver(place);
    for (const element of [document.documentElement, document.querySelector("[data-footer]"), ul]) if (element) observer.observe(element);
    return () => {
      stop.abort();
      observer.disconnect();
    };
  });
}
