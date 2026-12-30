import { useLayoutEffect, useRef, useState } from 'react';

import { neighbour, type Direction } from './grid';
import type { Filter, State } from './state';

export const TITLE = 'title';
export const NOTE = 'note';
export const CONTEXT = 'context';
export const LIST = 'list';

export const titleElement = () => document.getElementById(TITLE);

/** The row of the open question. If it has none, the first one, and in an empty list what chooses the list. */
export const rowElement = () =>
  document.querySelector<HTMLElement>(`#${LIST} [aria-current]`) ??
  document.querySelector<HTMLElement>(`#${LIST} li button`) ??
  document.querySelector<HTMLElement>(
    `#${LIST} [role=tab][aria-selected=true]`,
  );

export const tabOf = (filter: Filter) => `show-${filter}`;
/** The button that leads to the earlier answers. */
export const EARLIER = 'earlier';
/** What chooses that list. */
export const focusTab = (filter: Filter) =>
  document.getElementById(tabOf(filter))?.focus();

export function focusTitle() {
  titleElement()?.focus();
}

/** Where one goes on when a question opens: its title, or the field if writing is all one can do. */
export function focusQuestion() {
  const field = document.querySelector<HTMLTextAreaElement>(
    `#${NOTE}[data-only]`,
  );
  if (!field) return focusTitle();
  field.focus();
  field.setSelectionRange(field.value.length, field.value.length);
}

/** The open part of a question, or what sends all of them. */
export function focusPart() {
  const part = document.querySelector<HTMLElement>('main [data-part-now]');
  // It is still on its way, so not to where it is now, but to where it will be.
  part?.focus({ preventScroll: true });
  const goal = part?.closest('[data-part]')
    ? document.querySelector('main [data-goal]')
    : part;
  goal?.scrollIntoView({ block: 'nearest' });
}

/** What sends several answers together. */
export const focusSend = () =>
  document.querySelector<HTMLElement>('main [data-send]')?.focus();

export function focusNote(): boolean {
  const note = document.getElementById(NOTE);
  note?.focus();
  return note !== null;
}

/** The option that has the focus: its picture, or its button. */
export const optionAt = (target: Element | null): string | null =>
  target?.closest<HTMLElement>('[data-option]')?.dataset.option ?? null;

/** To the name of a text, where they are shown one at a time. */
export const goToText = (option: string) =>
  document
    .querySelector<HTMLElement>(`main [data-stop="${option}"]:not([inert] *)`)
    ?.focus();

/** Where texts are shown one at a time. false: less than half of the text was in view. Now it is, as far as it fits. */
export function showText(): boolean {
  const text = document.querySelector('main [data-reading]:not([inert] *)');
  const page = text?.closest('[data-page]')?.getBoundingClientRect();
  if (!text || !page) return true;
  const box = text.getBoundingClientRect();
  const [top, bottom] = [
    Math.max(0, page.top),
    Math.min(innerHeight, page.bottom),
  ];
  if (
    Math.min(box.bottom, bottom) - Math.max(box.top, top) >=
    Math.min(box.height, bottom - top) / 2
  )
    return true;
  text.scrollIntoView({
    block: box.height > bottom - top ? 'start' : 'nearest',
  });
  return text.getBoundingClientRect().top === box.top;
}

/** Goes on to the next option. false: there is nothing, the arrow may scroll. */
export function moveToOption(
  direction: Direction,
  target: Element | null,
  recommended: string | null | undefined,
): boolean {
  // A text that goes on is scrolled while one is in it.
  if (
    (direction === 'up' || direction === 'down') &&
    target?.matches('[data-reading]') &&
    target.scrollHeight > target.clientHeight
  )
    return false;
  // One per option: its picture if there is one, otherwise its button.
  const stops = [
    ...document.querySelectorAll<HTMLElement>(
      'main [data-stop]:not([inert] *)',
    ),
  ];
  const from = stops.findIndex(stop => stop.dataset.stop === optionAt(target));
  if (from < 0) {
    const first =
      stops.find(
        stop =>
          stop.ariaCurrent === 'true' ||
          (stop.dataset.stop === recommended && stop.tabIndex >= 0),
      ) ?? stops[0];
    first?.focus();
    return first !== undefined;
  }
  // Their names stand below each other, but one goes through them as through pictures.
  if (
    (direction === 'left' || direction === 'right') &&
    stops.some(stop => stop.ariaCurrent)
  ) {
    stops[from + (direction === 'right' ? 1 : -1)]?.focus();
    return true;
  }
  const next = neighbour(
    stops.map(stop => stop.getBoundingClientRect()),
    from,
    direction,
  );
  if (next !== null) {
    stops[next]?.focus();
    return true;
  }
  if (direction === 'down') return focusNote();
  if (direction === 'up') focusTitle();
  return direction === 'up';
}

const answersElement = () =>
  document.querySelector<HTMLElement>('[data-all-answers]');
/** If one of the answers in that list has the focus, the list as a whole gets it. */
export function leaveAnswer(target: Element | null) {
  const list = answersElement();
  if (list?.contains(target)) list.focus();
}
/** false: at least half of it was outside of what one sees of the list. Now it is there, as far as it fits. */
export function showAnswer(option: string): boolean {
  const list = answersElement();
  const row = list?.querySelector(`[data-option="${option}"]`);
  if (!list || !row) return false;
  const [box, view] = [
    row.getBoundingClientRect(),
    list.getBoundingClientRect(),
  ];
  const seen = Math.min(box.bottom, view.bottom) - Math.max(box.top, view.top);
  if (seen >= Math.min(box.height, view.height) / 2) return true;
  const before = list.scrollTop;
  row.scrollIntoView({ block: 'center' });
  return list.scrollTop === before;
}
/** Remembers what was in view, for `showUnseen`. */
export function watchSeen(list: HTMLElement) {
  const watch = new IntersectionObserver(
    entries => {
      for (const { target, isIntersecting } of entries)
        if (isIntersecting) target.setAttribute('data-seen', '');
    },
    { root: list, threshold: 0.5 },
  );
  for (const row of list.querySelectorAll('[data-option], [data-send]'))
    watch.observe(row);
  return () => watch.disconnect();
}
/** false: one of the ticks, or the button that sends them, wasn't in view since the list is open. Now it is. */
export function showUnseen(): boolean {
  const list = answersElement();
  if (!list) return false;
  const next = [
    ...list.querySelectorAll(
      '[data-option]:has([aria-checked=true]), [data-send]',
    ),
  ].find(row => !row.hasAttribute('data-seen'));
  next?.scrollIntoView({ block: 'center' });
  next?.setAttribute('data-seen', '');
  return !next;
}
/** Up and down in that list, also from outside of it. false: it isn't open. */
export function moveInAnswers(
  direction: 'up' | 'down',
  target: Element | null,
): boolean {
  const list = answersElement();
  if (!list) return false;
  const stops = [...list.querySelectorAll<HTMLElement>('button')];
  const from = stops.findIndex(stop => stop === target);
  stops[
    direction === 'down'
      ? Math.min(from + 1, stops.length - 1)
      : Math.max(from - 1, 0)
  ]?.focus();
  return true;
}

/** Follows the state. At once, so that the next key already finds the new place. And only once each. */
export function useFocusWhereItBelongs(focus: State['focus']) {
  const focused = useRef(0);
  const opened = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (focus.count === focused.current) return;
    focused.current = focus.count;
    if (focus.place === 'list') rowElement()?.focus();
    else if (focus.place === 'part') focusPart();
    else if (focus.place === 'note') focusNote();
    else if (focus.place === 'earlier')
      document.getElementById(EARLIER)?.focus();
    else focusQuestion();
    // It got the focus once its buttons were there. They start as they are with it, instead of gliding there.
    const question = titleElement();
    if (question && question !== opened.current)
      for (const room of document.querySelectorAll('main .key-room'))
        for (const glide of room.getAnimations()) glide.finish();
    opened.current = question;
  }, [focus]);
}

/**
 * Gives the focus back as soon as something on top is closed, so that the next
 * key already works while it still fades. Base UI would wait until it is gone.
 * `back` gets what had the focus before, if that is still there.
 */
export function useFocusBack(
  open: boolean,
  back: (opener: HTMLElement | null) => HTMLElement | null,
) {
  const [now, setNow] = useState<{ open: boolean; opener: Element | null }>({
    open: false,
    opener: null,
  });
  if (now.open !== open)
    setNow({ open, opener: open ? document.activeElement : now.opener });
  const { opener } = now;
  const latest = useRef(back);
  useLayoutEffect(() => {
    latest.current = back;
  });
  const wasOpen = useRef(false);

  useLayoutEffect(() => {
    if (wasOpen.current && !open) {
      const there =
        opener instanceof HTMLElement &&
        opener !== document.body &&
        opener.isConnected &&
        // Something that lay on top itself is only still fading.
        !opener.closest('[role=dialog], [role=alertdialog]');
      const target = latest.current(there ? opener : null);
      if (target) target.focus();
      else focusQuestion();
    }
    wasOpen.current = open;
  }, [open, opener]);
}
