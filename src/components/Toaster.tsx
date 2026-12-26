import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Button } from "@/components/ui/button";
import { usePigeon } from "../context";
import { focusTitle } from "../focus";
import { ariaKeys, caps, whereOf } from "../keys";
import { isPixelArt } from "../pictures";
import { usePresence, type Shown } from "../presence";
import { lastPart, lastSent, type Toast } from "../state";
import { ToastStack } from "../toast-stack";
import { Key } from "./Key";
import { Check } from "./Rows";

const idOf = (toast: Toast) => toast.id;

/** What was just sent and can be taken back, and other short messages. The time runs in the state, nothing here pauses it. How they move: toast-stack.ts */
export function Toaster() {
  const { state } = usePigeon();
  const [shown, onGone] = usePresence(state.toasts, idOf);
  const list = useRef<HTMLUListElement>(null);
  const [stack] = useState(() => new ToastStack());
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const there = shown.filter((toast) => !toast.leaving);
  const fanned = (hovered || focused) && there.length > 1;
  // From the front to the back.
  const order = there.map((toast) => toast.key).reverse().join();

  useLayoutEffect(() => {
    const ul = list.current!;
    const arrange = () => void (ul.style.height = `${stack.arrange(order ? order.split(",").map(Number) : [], fanned)}px`);
    arrange();
    const observer = new ResizeObserver(() => {
      stack.measure();
      arrange();
    });
    for (const content of ul.querySelectorAll("[data-toast-content]")) observer.observe(content);
    return () => observer.disconnect();
  }, [stack, order, fanned]);

  return (
    <ul
      ref={list}
      role="list"
      aria-label="Just now"
      data-open={fanned || undefined}
      className={`toasts fixed right-10 bottom-4 z-30 w-86 max-w-[calc(100vw-2.5rem)] small:right-5 ${there.length > 0 ? "" : "pointer-events-none"}`}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      {shown.map((toast) => (
        <Row
          key={toast.key}
          shown={toast}
          stack={stack}
          newest={toast.key === lastSent(state)?.id && lastPart(state) === null}
          onGone={onGone}
        />
      ))}
    </ul>
  );
}

type RowProps = { shown: Shown<Toast>; stack: ToastStack; newest: boolean; onGone: (key: number) => void };

function Row({ shown, stack, newest, onGone }: RowProps) {
  const { pigeon, state, picture } = usePigeon();
  const { settings } = state;
  const { item: toast, key, leaving } = shown;
  const ref = useToast(stack, key, leaving, onGone);
  const text = `toast-${toast.id}`;
  const sent = toast.kind === "sent";

  return (
    <li ref={ref} inert={leaving} data-leaving={leaving || undefined} className="toast">
      <span data-toast-icon className={`toast-icon ${sent ? "text-answered" : "text-muted-foreground"}`}>
        {sent && toast.picture ? (
          <img
            src={picture(toast.picture.path)}
            alt=""
            className={`size-10.5 rounded-full bg-muted object-cover object-top ${isPixelArt(toast.picture) ? "[image-rendering:pixelated]" : ""}`}
          />
        ) : sent ? (
          <Check className="size-[1.375rem]" />
        ) : (
          <Info />
        )}
      </span>
      <div data-toast-content className="toast-content">
        <p id={text} data-toast-words className="min-w-0 pr-4.5 leading-[1.35]">
          <span className={`font-semibold ${sent ? "block truncate" : ""}`}>{toast.text}</span>
          {sent && <span className="block truncate text-small text-muted-foreground"> to {toast.thread.question.session}</span>}
        </p>
        {sent && (
          <Button
            className="mr-2.5 bg-toast-button"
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

function useToast(stack: ToastStack, key: number, leaving: boolean, onGone: (key: number) => void): RefObject<HTMLLIElement | null> {
  const ref = useRef<HTMLLIElement>(null);
  useLayoutEffect(() => stack.add(key, ref.current!), [stack, key]);
  const gone = useCallback(() => onGone(key), [onGone, key]);
  useLayoutEffect(() => {
    if (!leaving) return;
    // Its time is over while Undo has the focus.
    if (ref.current?.contains(document.activeElement)) focusTitle();
    stack.leave(key, gone);
  }, [stack, key, leaving, gone]);
  return ref;
}

function Info() {
  return (
    <svg aria-hidden className="size-[1.375rem]" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <circle cx="8" cy="8" r="6" />
      <path d="M8 7.5v3.2M8 5.2v.1" />
    </svg>
  );
}
