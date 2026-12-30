import { useEffect, useLayoutEffect, useRef } from 'react';

import { codexReady, connectionOf } from '../connection';
import { useClock, usePigeon } from '../context';
import { focusQuestion, LIST, tabOf } from '../focus';
import { ariaKeys, caps, goAriaKeys, goCaps, NUMBERED } from '../keys';
import { kindOf } from '../kinds';
import { firstShot, isPixelArt, shots as shotsOf } from '../pictures';
import { useLeaving, usePresence, type Shown } from '../presence';
import {
  FILTER_NAMES,
  isUnseen,
  numbersOf,
  rowsOf,
  type Filter,
} from '../state';
import { answerLine, clock, day, sender, since } from '../text';
import type { Thread } from '../types.gen';
import { Count } from './Count';
import { Edge } from './Edge';
import { Filter as FilterBar, PANEL } from './Filter';
import { FILTER_ICONS, KINDS, ListIcon } from './Icons';
import { Key } from './Key';
import { Pickup } from './Pickup';
import { UpdatePill } from './UpdatePill';

/** Always at the same place, right of the window's own buttons. */
export function SidebarButton() {
  const { pigeon, state } = usePigeon();
  const open = state.settings.sidebarOpen;
  const count = open ? 0 : (state.inbox?.waiting.length ?? 0);
  return (
    <button
      type="button"
      aria-label={
        count > 0 ? `Question list, ${count} waiting` : 'Question list'
      }
      aria-expanded={open}
      aria-controls={open ? LIST : undefined}
      aria-keyshortcuts={ariaKeys('sidebar', state.settings)}
      title={`${open ? 'Close' : 'Open'} the list (⌘B)`}
      className="absolute top-[9px] left-[94px] z-20 grid size-7 place-items-center rounded-[9px] text-muted-foreground hover:bg-secondary hover:text-foreground"
      onClick={() => pigeon.setSidebar(!open)}
    >
      <span className="not-with-cmd">
        <ListIcon className="size-[1.125rem]" />
      </span>
      {count > 0 && (
        // The list says it itself while it is open.
        <span className="glides not-with-cmd absolute -top-1 -right-2">
          <Count of={count} className="min-w-[1.125rem] px-[5px]" />
        </span>
      )}
      <Key
        caps={caps('sidebar', state.settings)}
        className="with-cmd absolute -left-1.5"
      />
    </button>
  );
}

const numberOf = (thread: Thread) => thread.number;

/** An empty list: its own icon and why there is nothing. */
function EmptyList({ of }: { of: Filter }) {
  const {
    settings: { deleteAfterDays },
    mac,
  } = usePigeon().state;
  const connection =
    mac && (codexReady(mac) ? 'ready' : connectionOf(mac).state);
  const Icon = FILTER_ICONS[of];
  const [title, about] = {
    // Not the words of the main window, both are often seen together.
    waiting: [
      'No open questions',
      connection === null || connection === 'ready' || connection === 'off'
        ? "You're all caught up."
        : 'No assistant connected yet.',
    ],
    answered: [
      'Nothing answered yet',
      `Your answers stay here${deleteAfterDays === null ? '' : ` for ${deleteAfterDays} days`}.`,
    ],
    notPickedUp: [
      'No unclaimed answers',
      "Answers appear here if a session hasn't picked them up after a few seconds.",
    ],
  }[of];
  return (
    <div className="glides m-auto px-1 py-6 text-center text-balance">
      <Icon className="mx-auto mb-3 size-8 text-muted-foreground" />
      <p className="font-semibold">{title}</p>
      <p className="mt-0.5 text-small text-muted-foreground">{about}</p>
    </div>
  );
}

export function Sidebar() {
  const { pigeon, state } = usePigeon();
  const open = state.settings.sidebarOpen;
  const nav = useRef<HTMLElement>(null);

  // Closing the list would take the focus along.
  useLayoutEffect(() => {
    if (!open && nav.current?.contains(document.activeElement)) focusQuestion();
  }, [open]);

  return (
    <nav
      ref={nav}
      id={LIST}
      aria-label="Questions"
      data-open={open || undefined}
      className="list flex min-h-0 min-w-0 flex-col bg-muted px-3 pt-2.5 pb-2.5"
    >
      <div
        data-tauri-drag-region
        className="flex h-[2.4375rem] shrink-0 items-start justify-end"
      >
        <UpdatePill update={state.update} onRestart={() => pigeon.restart()} />
      </div>
      <Rows key={state.filter} />
      <FilterBar />
    </nav>
  );
}

/** One of the three lists. Each starts at its top. */
function Rows() {
  const { state } = usePigeon();
  const now = useClock();
  const { filter } = state;
  const [rows, onGone] = usePresence(state.inbox![filter], numberOf);
  const days =
    filter === 'answered' ? byDay(rows, now) : [{ name: null, rows }];

  return (
    <div
      id={PANEL}
      role="tabpanel"
      aria-labelledby={tabOf(filter)}
      className="scrolls -mx-3 -mt-1 flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto px-3 pt-1 pb-1 [--edge:var(--muted)] narrow:overflow-visible"
    >
      <Edge side="top" />
      {rows.length === 0 && <EmptyList of={filter} />}
      <div className="glides">
        {days.map(({ name, rows }) => (
          <section
            key={name}
            aria-label={name ?? FILTER_NAMES[filter]}
            className="not-first:mt-4"
          >
            {name && (
              <h2 className="px-2.5 pb-0.5 text-small font-bold text-muted-foreground first-letter:uppercase">
                {name}
              </h2>
            )}
            <ul>
              {rows.map(row => (
                <Row key={row.key} shown={row} onGone={onGone} />
              ))}
            </ul>
          </section>
        ))}
      </div>
      <Edge side="bottom" />
    </div>
  );
}

/** "today", "yesterday", "12 Dec", in the order the rows have. */
function byDay(rows: Shown<Thread>[], now: number) {
  const days: { name: string; rows: Shown<Thread>[] }[] = [];
  for (const row of rows) {
    const name = day(row.item.answer?.at ?? row.item.askedAt, now);
    if (days.at(-1)?.name === name) days.at(-1)!.rows.push(row);
    else days.push({ name, rows: [row] });
  }
  return days;
}

function Row({
  shown,
  onGone,
}: {
  shown: Shown<Thread>;
  onGone: (key: number) => void;
}) {
  const { pigeon, state } = usePigeon();
  const now = useClock();
  const { item: thread, leaving, arrived } = shown;
  const { question, answer } = thread;
  const position = leaving ? 0 : numbersOf(state).indexOf(thread.number) + 1;
  const open = !leaving && state.selected === thread.number;
  const fresh = isUnseen(state, thread);
  const pictures = state.settings.listPictures;
  const numbered = position >= 1 && position <= NUMBERED;
  // The list is one stop for Tab.
  const stop = rowsOf(state).some(t => t.number === state.selected)
    ? open
    : position === 1;
  const item = useLeaving<HTMLLIElement>(shown.key, leaving, onGone);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Only the list scrolls. In one column the page would jump away from the question.
    if (open && matchMedia('(width >= 40em)').matches)
      button.current?.scrollIntoView({ block: 'nearest' });
  }, [open]);

  return (
    <li
      ref={item}
      inert={leaving}
      data-leaving={leaving || undefined}
      // Teal for a moment, unless the session took it back.
      data-answered={
        (leaving &&
          state.toasts.some(
            toast =>
              toast.kind === 'sent' && toast.thread.number === thread.number,
          )) ||
        undefined
      }
      // A new question glides in from the right. One that comes back is open and returns the way it left.
      data-arrived={arrived ? (open ? 'back' : 'new') : undefined}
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
          data-row={thread.number}
          data-heavy
          className={`pressable group mb-[3px] flex w-full gap-[11px] rounded-field p-2.5 text-left -outline-offset-4 ${open ? 'bg-secondary' : 'hover:bg-secondary/50'}`}
          onClick={() =>
            pigeon.dispatch({
              type: 'select',
              number: thread.number,
              place: 'question',
            })
          }
        >
          {pictures && (
            <span
              data-picture
              className="relative shrink-0 self-start small:hidden"
            >
              <Thumbnail thread={thread} open={open} />
              {/* The gap around it is the row showing through, like at the numbers on the three lists. */}
              {fresh && (
                <span
                  aria-hidden
                  data-new
                  className={`absolute -top-[0.1875rem] -left-[0.1875rem] size-3 rounded-full border-2 bg-answered ${open ? 'border-secondary' : 'border-muted'}`}
                />
              )}
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="flex justify-between gap-2 text-small text-muted-foreground">
              <span className="flex min-w-0">
                {/* Without the picture, or room for it, it is the first thing in the line, as high as its words. */}
                {fresh && (
                  <span
                    aria-hidden
                    data-new
                    className={`mt-[0.336rem] mr-1.5 size-2 shrink-0 rounded-full bg-answered ${pictures ? 'hidden small:block' : ''}`}
                  />
                )}
                <span className="min-w-0">{sender(question)}</span>
              </span>
              <span className="grid min-w-10 shrink-0 text-right">
                <span
                  className={`col-start-1 row-start-1 ${numbered ? 'not-with-cmd' : ''}`}
                >
                  {answer && state.filter === 'answered'
                    ? clock(answer.at)
                    : since(answer ? answer.at : thread.askedAt, now)}
                </span>
                {numbered && (
                  <Key
                    caps={goCaps(position)}
                    className="with-cmd col-start-1 row-start-1 justify-self-end"
                  />
                )}
              </span>
            </span>
            <span className="block leading-[1.35] font-semibold">
              {fresh && <span className="sr-only">New: </span>}
              {question.title}
            </span>
            {answer ? (
              <span className="flex gap-1 text-small text-muted-foreground">
                <Pickup thread={thread} size="sm" />
                <span className="line-clamp-2 whitespace-pre-line">
                  You: {answerLine(question, answer)}
                </span>
              </span>
            ) : (
              (question.blocked || thread.change !== null) && (
                <span className="mt-[5px] flex flex-wrap gap-1">
                  {question.blocked && (
                    <Tag className="bg-blocked text-on-blocked">Blocked</Tag>
                  )}
                  {thread.change !== null && (
                    <Tag className={open ? 'bg-background' : 'bg-secondary'}>
                      Updated
                    </Tag>
                  )}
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
  return (
    <span
      className={`rounded-full px-[9px] py-px text-tag font-bold ${className}`}
    >
      {children}
    </span>
  );
}

function Thumbnail({ thread, open }: { thread: Thread; open: boolean }) {
  const { picture } = usePigeon();
  const shots = shotsOf(thread.question).filter(
    ({ media }) => media.kind === 'image',
  );
  // Of an answered one what was chosen, that is how one finds it again.
  const shot = thread.answer
    ? shots.find(({ option }) => option && option.id === thread.answer?.option)
    : shots[firstShot(thread.question, shots)];
  const media = shot?.media;
  const look = `size-[2.875rem] rounded-[12px] ${open ? 'bg-background' : 'bg-secondary'}`;
  if (!media) {
    const Icon = KINDS[kindOf(thread.question)];
    return (
      <span className={`${look} grid place-items-center text-muted-foreground`}>
        <Icon className="size-[1.375rem]" />
      </span>
    );
  }
  return (
    <img
      src={picture(media.path)}
      alt=""
      className={`${look} object-cover object-top ${isPixelArt(media) ? '[image-rendering:pixelated]' : ''}`}
    />
  );
}
