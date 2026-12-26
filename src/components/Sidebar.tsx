import { useEffect, useLayoutEffect, useRef } from "react";
import { usePigeon } from "../context";
import { focusTitle, LIST } from "../focus";
import { ariaKeys, caps, goAriaKeys, goCaps, NUMBERED } from "../keys";
import { firstShot, fullSizeShots, isPixelArt } from "../pictures";
import { useLeaving, usePresence, type Shown } from "../presence";
import { numbersOf } from "../state";
import { answerLine, initials, sender, since } from "../text";
import type { Thread } from "../types.gen";
import { Key } from "./Key";

/** Always at the same place, right of the window's own buttons. */
export function SidebarButton() {
  const { pigeon, state } = usePigeon();
  const open = state.settings.sidebarOpen;
  const count = open ? 0 : (state.inbox?.waiting.length ?? 0);
  return (
    <button
      type="button"
      aria-label={count > 0 ? `Question list, ${count} waiting` : "Question list"}
      aria-expanded={open}
      aria-controls={open ? LIST : undefined}
      aria-keyshortcuts={ariaKeys("sidebar", state.settings)}
      title={`${open ? "Close" : "Open"} the list (⌘B)`}
      className="absolute top-[9px] left-[84px] z-20 grid size-7 place-items-center rounded-[9px] text-muted-foreground hover:bg-secondary hover:text-foreground"
      onClick={() => pigeon.setSidebar(!open)}
    >
      <svg aria-hidden className="not-with-cmd" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
        <rect x="1.75" y="2.75" width="12.5" height="10.5" rx="2.5" />
        <path d="M6.25 3v10" />
      </svg>
      {count > 0 && (
        // The list says it itself while it is open.
        <span className="not-with-cmd absolute -top-1 -right-2 min-w-[1.125rem] rounded-full bg-secondary px-[5px] text-center text-tag font-bold whitespace-nowrap text-foreground">
          {count}
        </span>
      )}
      <Key caps={caps("sidebar", state.settings)} className="with-cmd absolute -left-2" />
    </button>
  );
}

const numberOf = (thread: Thread) => thread.number;

export function Sidebar() {
  const { state } = usePigeon();
  const open = state.settings.sidebarOpen;
  const { waiting, notPickedUp } = state.inbox!;
  const [waitingRows, waitingGone] = usePresence(waiting, numberOf);
  const [otherRows, otherGone] = usePresence(notPickedUp, numberOf);
  const nav = useRef<HTMLElement>(null);

  // Closing the list would take the focus along.
  useLayoutEffect(() => {
    if (!open && nav.current?.contains(document.activeElement)) focusTitle();
  }, [open]);

  return (
    <nav
      ref={nav}
      id={LIST}
      aria-label="Inbox"
      data-open={open || undefined}
      className="list flex min-h-0 min-w-0 flex-col bg-muted px-3 pt-2.5 pb-3"
    >
      <div data-tauri-drag-region className="flex items-center pr-2.5 pb-3.5 pl-[112px]">
        <h2 data-tauri-drag-region className="font-heading text-name font-bold">
          Pigeon
        </h2>
        {waiting.length > 0 && (
          <span className="ml-auto rounded-full bg-secondary px-[9px] py-0.5 text-tag font-bold">
            {waiting.length}
            <span className="sr-only"> waiting</span>
          </span>
        )}
      </div>
      <div className="-mx-3 -mt-1 flex min-h-0 flex-1 flex-col overflow-y-auto narrow:overflow-visible px-3 pt-1 pb-1">
        {waitingRows.length > 0 && (
          <ul aria-label="Waiting">
            {waitingRows.map((row) => (
              <Row key={row.key} shown={row} onGone={waitingGone} />
            ))}
          </ul>
        )}
        {otherRows.length > 0 && (
          <section aria-labelledby="not-picked-up" className="mt-auto pt-6">
            <h2 id="not-picked-up" className="px-2.5 pb-0.5 text-small font-bold text-muted-foreground">
              Not picked up yet
            </h2>
            <ul>
              {otherRows.map((row) => (
                <Row key={row.key} shown={row} onGone={otherGone} />
              ))}
            </ul>
          </section>
        )}
      </div>
    </nav>
  );
}

function Row({ shown, onGone }: { shown: Shown<Thread>; onGone: (key: number) => void }) {
  const { pigeon, state, now } = usePigeon();
  const { item: thread, leaving, arrived } = shown;
  const { question, answer } = thread;
  const position = leaving ? 0 : numbersOf(state).indexOf(thread.number) + 1;
  const open = !leaving && state.selected === thread.number;
  const numbered = position >= 1 && position <= NUMBERED;
  // The list is one stop for Tab.
  const stop = state.selected === null ? position === 1 : open;
  const item = useLeaving<HTMLLIElement>(shown.key, leaving, onGone);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Only the list scrolls. In one column the page would jump away from the question.
    if (open && matchMedia("(width >= 40em)").matches) button.current?.scrollIntoView({ block: "nearest" });
  }, [open]);

  return (
    <li
      ref={item}
      inert={leaving}
      data-leaving={leaving || undefined}
      // A new question only fades in. One that comes back is open and returns the way it left.
      data-arrived={arrived ? (open ? "back" : "new") : undefined}
      className="row folds"
    >
      <div className="overflow-y-clip">
        <button
          ref={button}
          type="button"
          tabIndex={stop ? 0 : -1}
          aria-current={open || undefined}
          aria-keyshortcuts={numbered ? goAriaKeys(position) : undefined}
          // The focus line is inside, so nothing cuts it off.
          data-heavy
          className={`pressable group mb-[3px] flex w-full cursor-default gap-[11px] rounded-field p-2.5 text-left -outline-offset-4 ${open ? "bg-secondary" : "hover:bg-secondary/50"}`}
          onClick={() => pigeon.dispatch({ type: "select", number: thread.number, place: "question" })}
        >
          <Thumbnail thread={thread} open={open} />
          <span className="min-w-0 flex-1">
            <span className="flex justify-between gap-2 text-small text-muted-foreground">
              <span>{sender(question)}</span>
              <span className="grid min-w-10 shrink-0 text-right">
                <span className={`col-start-1 row-start-1 ${numbered ? "not-with-cmd" : ""}`}>
                  {since(answer ? answer.at : thread.askedAt, now)}
                </span>
                {numbered && (
                  <Key caps={goCaps(position)} className="with-cmd col-start-1 row-start-1 justify-self-end text-foreground" />
                )}
              </span>
            </span>
            <span className="block leading-[1.35] font-semibold">{question.title}</span>
            {answer ? (
              <span className="line-clamp-2 text-small text-muted-foreground">You: {answerLine(question, answer)}</span>
            ) : (
              (question.blocked || thread.change !== null) && (
                <span className="mt-[5px] flex flex-wrap gap-1">
                  {question.blocked && <Tag className="bg-blocked text-on-blocked">Blocked</Tag>}
                  {thread.change !== null && <Tag className={open ? "bg-background" : "bg-secondary"}>Updated</Tag>}
                </span>
              )
            )}
          </span>
        </button>
      </div>
    </li>
  );
}

function Tag({ className, children }: { className: string; children: string }) {
  return <span className={`rounded-full px-[9px] py-px text-tag font-bold ${className}`}>{children}</span>;
}

function Thumbnail({ thread, open }: { thread: Thread; open: boolean }) {
  const { picture } = usePigeon();
  const media = thread.answer ? undefined : fullSizeShots(thread.question)[firstShot(thread.question)]?.media;
  const look = `size-[2.875rem] shrink-0 rounded-[12px] small:hidden ${open ? "bg-background" : "bg-secondary"}`;
  if (!media) {
    return (
      <span aria-hidden className={`${look} grid place-items-center font-bold text-muted-foreground`}>
        {initials(thread.question.session)}
      </span>
    );
  }
  return (
    <img
      src={picture(media.path)}
      alt=""
      className={`${look} object-cover object-top ${isPixelArt(media) ? "[image-rendering:pixelated]" : ""}`}
    />
  );
}
