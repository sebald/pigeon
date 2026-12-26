import { useEffect, useLayoutEffect, useRef } from "react";
import { usePigeon } from "../context";
import { focusQuestion } from "../focus";
import { firstShot, fullSizeShots, isPixelArt } from "../pictures";
import { ariaKeys } from "../keys";
import { answerLine, initials, sender, since } from "../text";
import type { Thread } from "../types.gen";

const LIST = "list";

/** Always at the same place, right of the window's own buttons. */
export function SidebarButton() {
  const { pigeon, state } = usePigeon();
  const open = state.settings.sidebarOpen;
  return (
    <button
      type="button"
      aria-label="Mail list"
      aria-expanded={open}
      aria-controls={open ? LIST : undefined}
      aria-keyshortcuts={ariaKeys("sidebar", true)}
      title={`${open ? "Close" : "Open"} the list (⌘B)`}
      className="absolute top-[19px] left-[84px] z-10 grid size-7 place-items-center rounded-[9px] text-muted-foreground hover:bg-secondary hover:text-foreground"
      onClick={() => pigeon.setSidebar(!open)}
    >
      <svg aria-hidden width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
        <rect x="1.75" y="2.75" width="12.5" height="10.5" rx="2.5" />
        <path d="M6.25 3v10" />
      </svg>
    </button>
  );
}

export function Sidebar() {
  const { state } = usePigeon();
  const { waiting, notPickedUp } = state.inbox!;
  const nav = useRef<HTMLElement>(null);

  // Closing the list would take the focus along.
  useLayoutEffect(() => {
    const list = nav.current;
    return () => {
      if (list?.contains(document.activeElement)) focusQuestion();
    };
  }, []);

  return (
    <nav ref={nav} id={LIST} aria-label="Inbox" className="flex min-h-0 min-w-0 flex-col bg-muted px-3 pt-5 pb-3">
      <div data-tauri-drag-region className="flex items-center pr-2.5 pb-3.5 pl-[108px]">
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
        {waiting.length > 0 && (
          <ul aria-label="Waiting">
            {waiting.map((thread) => (
              <Row key={thread.number} thread={thread} />
            ))}
          </ul>
        )}
        {notPickedUp.length > 0 && (
          <section aria-labelledby="not-picked-up" className="mt-auto pt-6">
            <h2 id="not-picked-up" className="px-2.5 pb-0.5 text-small font-bold text-muted-foreground">
              Not picked up yet
            </h2>
            <ul>
              {notPickedUp.map((thread) => (
                <Row key={thread.number} thread={thread} />
              ))}
            </ul>
          </section>
        )}
      </div>
    </nav>
  );
}

function Row({ thread }: { thread: Thread }) {
  const { pigeon, state, now } = usePigeon();
  const { mail, answer } = thread;
  const open = state.selected === thread.number;
  const ref = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Only the list scrolls. In one column the page would jump away from the mail.
    if (open && matchMedia("(width >= 40em)").matches) ref.current?.scrollIntoView({ block: "nearest" });
  }, [open]);

  return (
    <li className="mb-[3px]">
      <button
        ref={ref}
        type="button"
        aria-current={open || undefined}
        className={`group flex w-full cursor-default gap-[11px] rounded-field p-2.5 text-left ${open ? "bg-secondary" : "hover:bg-secondary/50"}`}
        onClick={() => pigeon.dispatch({ type: "select", number: thread.number })}
      >
        <Thumbnail thread={thread} open={open} />
        <span className="min-w-0 flex-1">
          <span className="flex justify-between gap-2 text-small text-muted-foreground">
            <span>{sender(mail)}</span>
            <span className="shrink-0">{since(answer ? answer.at : thread.askedAt, now)}</span>
          </span>
          <span className="block leading-[1.35] font-semibold">{mail.question}</span>
          {answer ? (
            <span className="line-clamp-2 text-small text-muted-foreground">You: {answerLine(mail, answer)}</span>
          ) : (
            (mail.blocked || thread.change !== null) && (
              <span className="mt-[5px] flex flex-wrap gap-1">
                {mail.blocked && <Tag className="bg-blocked text-on-blocked">Blocked</Tag>}
                {thread.change !== null && <Tag className={open ? "bg-background" : "bg-secondary"}>Updated</Tag>}
              </span>
            )
          )}
        </span>
      </button>
    </li>
  );
}

function Tag({ className, children }: { className: string; children: string }) {
  return <span className={`rounded-full px-[9px] py-px text-tag font-bold ${className}`}>{children}</span>;
}

function Thumbnail({ thread, open }: { thread: Thread; open: boolean }) {
  const { picture } = usePigeon();
  const media = thread.answer ? undefined : fullSizeShots(thread.mail)[firstShot(thread.mail)]?.media;
  const look = `size-[2.875rem] shrink-0 rounded-[12px] small:hidden ${open ? "bg-background" : "bg-secondary"}`;
  if (!media) {
    return (
      <span aria-hidden className={`${look} grid place-items-center font-bold text-muted-foreground`}>
        {initials(thread.mail.session)}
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
