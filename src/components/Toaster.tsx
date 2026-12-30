import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react';

import { Button } from '@/components/ui/button';

import { usePigeon } from '../context';
import { focusQuestion } from '../focus';
import { ariaKeys, caps, whereOf } from '../keys';
import { isPixelArt } from '../pictures';
import { usePresence, type Shown } from '../presence';
import { lastPart, lastSent, type Toast, type Tone } from '../state';
import { ToastStack } from '../toast-stack';
import { HourglassIcon } from './Hourglass';
import {
  CheckCheckIcon,
  CheckIcon,
  CloseIcon,
  InfoIcon,
  ProblemIcon,
} from './Icons';

/** The circle is ours and has the colour, the sign lies in it. */
const SIGNS: Record<Tone, { Icon: typeof CheckIcon; look: string }> = {
  good: { Icon: CheckIcon, look: 'bg-answered text-background' },
  info: { Icon: InfoIcon, look: 'bg-muted-foreground text-background' },
  problem: { Icon: ProblemIcon, look: 'bg-blocked text-on-blocked' },
};

const idOf = (toast: Toast) => toast.id;

/** What was just sent and can be taken back, and other short messages. The time runs in the state, nothing here pauses it. How they move: toast-stack.ts */
export function Toaster() {
  const { state } = usePigeon();
  const open = useMemo(
    () => state.toasts.filter(toast => toast.kind !== 'sent' || !toast.closed),
    [state.toasts],
  );
  const [shown, onGone] = usePresence(open, idOf);
  const list = useRef<HTMLUListElement>(null);
  const [stack] = useState(() => new ToastStack());
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  // The key stays on it, unseen, after the time for Undo: see Row.
  const newest =
    lastSent(state) ?? state.toasts.findLast(toast => toast.kind !== 'info');
  const there = shown.filter(toast => !toast.leaving);
  const fanned = (hovered || focused) && there.length > 1;
  // From the front to the back.
  const order = there
    .map(toast => toast.key)
    .reverse()
    .join();

  useLayoutEffect(() => {
    const ul = list.current!;
    const arrange = () =>
      void (ul.style.height = `${stack.arrange(order ? order.split(',').map(Number) : [], fanned)}px`);
    arrange();
    const observer = new ResizeObserver(() => {
      stack.measure();
      arrange();
    });
    for (const content of ul.querySelectorAll('[data-toast-content]'))
      observer.observe(content);
    return () => observer.disconnect();
  }, [stack, order, fanned]);

  useStepAside(list, order);

  return (
    <ul
      ref={list}
      role="list"
      aria-label="Just now"
      data-open={fanned || undefined}
      className={`toasts fixed right-10 bottom-4 z-30 w-86 max-w-[calc(100vw-2.5rem)] small:right-5 ${fanned ? '' : 'pointer-events-none'}`}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      {shown.map(toast => (
        <Row
          key={toast.key}
          shown={toast}
          stack={stack}
          newest={toast.key === newest?.id && lastPart(state) === null}
          onGone={onGone}
        />
      ))}
    </ul>
  );
}

type RowProps = {
  shown: Shown<Toast>;
  stack: ToastStack;
  newest: boolean;
  onGone: (key: number) => void;
};

function Row({ shown, stack, newest, onGone }: RowProps) {
  const { pigeon, state, picture } = usePigeon();
  const { settings } = state;
  const { item: toast, key, leaving } = shown;
  const ref = useToast(stack, key, leaving, onGone);
  const text = `toast-${toast.id}`;
  const answer = toast.kind === 'info' ? null : toast;
  const undoable = toast.kind === 'sent';
  const waiting = toast.kind === 'delivery' && !toast.to;
  const to = toast.kind === 'delivery' ? toast.to : null;
  const tone = toast.kind === 'info' ? toast.tone : 'good';
  const { Icon, look } = SIGNS[tone];

  // Its time is over while Undo has the focus, but the toast stays.
  useLayoutEffect(() => {
    if (
      !undoable &&
      ref.current
        ?.querySelector('[data-toast-undo]')
        ?.contains(document.activeElement)
    )
      focusQuestion();
  }, [ref, undoable]);

  return (
    <li
      ref={ref}
      inert={leaving}
      data-leaving={leaving || undefined}
      className="toast"
    >
      <span data-toast-icon className="toast-icon">
        {waiting ? (
          <span
            role="img"
            aria-label="Waiting for pickup"
            title="Waiting for pickup"
            className="toast-sign grid size-10.5 place-items-center rounded-full bg-muted text-muted-foreground"
          >
            <HourglassIcon count={1} className="size-6" />
          </span>
        ) : answer?.picture && !to ? (
          <img
            src={picture(answer.picture.path)}
            alt=""
            className={`toast-sign size-10.5 rounded-full bg-muted object-cover object-top ${isPixelArt(answer.picture) ? '[image-rendering:pixelated]' : ''}`}
          />
        ) : (
          <span
            data-tone={tone}
            className={`toast-sign grid size-10.5 place-items-center rounded-full ${look}`}
          >
            {to ? (
              <CheckCheckIcon className="size-6" />
            ) : (
              <Icon className="size-6" />
            )}
          </span>
        )}
      </span>
      <div data-toast-content className="toast-content">
        <p
          id={text}
          data-toast-words
          className="min-w-0 pr-4.5 leading-[1.35] narrow:pr-3"
        >
          <span className={`font-semibold ${answer ? 'block truncate' : ''}`}>
            {to ? 'Delivered' : toast.text}
          </span>
          {answer && (
            <span className="block truncate text-small text-muted-foreground">
              {' '}
              {to === 'other'
                ? answer.text
                : `to ${answer.thread.question.session}`}
            </span>
          )}
        </p>
        {/* Keeps its room until the words change, so that the toast gets narrower only once. */}
        {answer && !to && (
          <span
            data-toast-action
            className="mr-2.5 grid shrink-0 place-items-center *:col-start-1 *:row-start-1"
          >
            {/* The toast gets its new width at once, and goes straight there. The button glides in it. */}
            <Button
              inert
              aria-hidden
              tabIndex={-1}
              className="at-once invisible"
              keys={newest ? caps('undo', settings) : []}
              where={whereOf('undo')}
            >
              Undo
            </Button>
            <Button
              data-toast-undo
              variant="toast"
              className={`justify-self-end ${undoable ? '' : 'invisible'}`}
              keys={newest ? caps('undo', settings) : []}
              where={whereOf('undo')}
              aria-describedby={text}
              aria-keyshortcuts={
                newest ? ariaKeys('undo', settings) : undefined
              }
              onClick={() => pigeon.undo(answer.thread.number)}
            >
              Undo
            </Button>
            {waiting && (
              <span className="text-small font-semibold text-muted-foreground">
                Waiting
              </span>
            )}
          </span>
        )}
      </div>
      {/* Where the picture is, so that nothing has to make room for it. */}
      <Button
        variant="toast"
        size="icon-sm"
        aria-label="Close"
        aria-describedby={text}
        className="toast-close"
        onClick={() => pigeon.dispatch({ type: 'closeToast', id: toast.id })}
      >
        <CloseIcon />
      </Button>
    </li>
  );
}

function useToast(
  stack: ToastStack,
  key: number,
  leaving: boolean,
  onGone: (key: number) => void,
): RefObject<HTMLLIElement | null> {
  const ref = useRef<HTMLLIElement>(null);
  useLayoutEffect(() => stack.add(key, ref.current!), [stack, key]);
  const gone = useCallback(() => onGone(key), [onGone, key]);
  useLayoutEffect(() => {
    if (!leaving) return;
    // Its time is over while Undo has the focus.
    if (ref.current?.contains(document.activeElement)) focusQuestion();
    stack.leave(key, gone);
  }, [stack, key, leaving, gone]);
  return ref;
}

/** They may lie on top of buttons, but never on the one that has the focus. Then they go up a bit. */
function useStepAside(list: RefObject<HTMLUListElement | null>, order: string) {
  useLayoutEffect(() => {
    const look = () => {
      // oxlint-disable-next-line react/immutability -- an element, not a value of React
      const ul = list.current!;
      const focused = document.activeElement;
      ul.style.translate = '';
      if (!order || !focused?.matches('main :is(button, textarea)')) return;
      const at = focused.getBoundingClientRect();
      // Where they will lie, not where they are on their way.
      const home = {
        left: ul.offsetLeft,
        top: ul.offsetTop,
        bottom: ul.offsetTop + ul.offsetHeight,
      };
      if (
        at.right <= home.left ||
        at.bottom <= home.top ||
        at.top >= home.bottom ||
        at.height > innerHeight / 3
      )
        return;
      ul.style.translate = `0 ${at.top - 12 - home.bottom}px`;
    };
    look();
    document.addEventListener('focusin', look);
    document.addEventListener('focusout', look);
    window.addEventListener('resize', look);
    return () => {
      document.removeEventListener('focusin', look);
      document.removeEventListener('focusout', look);
      window.removeEventListener('resize', look);
    };
  }, [list, order]);
}
