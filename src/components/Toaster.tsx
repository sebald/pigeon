import { useLayoutEffect, useRef, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { usePigeon } from "../context";
import { focusQuestion } from "../focus";
import { ariaKeys, caps, whereOf } from "../keys";
import { useLeaving, usePresence, type Shown } from "../presence";
import { lastSent, type Toast } from "../state";
import { liftOf } from "../toast-place";
import { Key } from "./Key";

const idOf = (toast: Toast) => toast.id;

/** What was just sent and can be taken back, and other short messages. The time runs in the state, nothing here pauses it. */
export function Toaster() {
  const { state } = usePigeon();
  const [shown, onGone] = usePresence(state.toasts, idOf);
  const list = useRef<HTMLUListElement>(null);
  usePlace(list, shown.some((toast) => !toast.leaving));
  return (
    <ul
      ref={list}
      role="list"
      aria-label="Just now"
      className="toasts pointer-events-none fixed right-10 bottom-0 z-30 max-w-[calc(100vw-5rem)] small:right-5 small:max-w-[calc(100vw-2.5rem)]"
    >
      {shown.map((toast) => (
        <Row key={toast.key} shown={toast} newest={toast.key === lastSent(state)?.id} onGone={onGone} />
      ))}
    </ul>
  );
}

function Row({ shown, newest, onGone }: { shown: Shown<Toast>; newest: boolean; onGone: (key: number) => void }) {
  const { pigeon, state } = usePigeon();
  const { letterKeys } = state.settings;
  const { item: toast, leaving } = shown;
  const ref = useLeaving<HTMLLIElement>(shown.key, leaving, onGone);
  const text = `toast-${toast.id}`;

  // Its time is over while Undo has the focus.
  useLayoutEffect(() => {
    if (leaving && ref.current?.contains(document.activeElement)) focusQuestion();
  }, [leaving, ref]);

  return (
    <li ref={ref} inert={leaving} data-leaving={leaving || undefined} data-arrived className="toast folds">
      <div className="flex justify-end">
        <div className="pointer-events-auto mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-field bg-secondary py-2 pr-2.5 pl-3.5 outline-4 outline-background">
          {toast.kind === "sent" && (
            <svg
              aria-hidden
              className="text-answered"
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 8.5l3.2 3.2L13 4.8" />
            </svg>
          )}
          <p id={text} className="min-h-8 min-w-0 flex-1 content-center pr-1 leading-[1.35]">
            <span className="font-semibold">{toast.text}</span>
            {toast.kind === "sent" && <span className="block text-small text-muted-foreground">You can take it back</span>}
          </p>
          {toast.kind === "sent" && (
            <Button
              className="bg-background"
              aria-describedby={text}
              aria-keyshortcuts={newest ? ariaKeys("undo", letterKeys) : undefined}
              onClick={() => pigeon.undo(toast.thread.number)}
            >
              Undo
              {newest && <Key caps={caps("undo", letterKeys)} where={whereOf("undo")} />}
            </Button>
          )}
        </div>
      </div>
    </li>
  );
}

/** Above the note field, and out of the way of whatever has the focus. */
function usePlace(list: RefObject<HTMLUListElement | null>, any: boolean) {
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
