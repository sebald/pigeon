import { useLayoutEffect, type RefObject } from 'react';

import type { FullSizeHandle } from './components/FullSize';
import {
  focusNote,
  focusSend,
  focusTab,
  focusTitle,
  goToText,
  LIST,
  moveInAnswers,
  leaveAnswer,
  moveToOption,
  showAnswer,
  showText,
  showUnseen,
  NOTE,
  optionAt,
} from './focus';
import { answersFor, canSee } from './full-size';
import type { Direction } from './grid';
import { hold, HOLD_MS, type Hold, type HoldEvent } from './hold';
import { keepPlace } from './keep-place';
import { stayWhilePressed } from './key-room';
import { commandFor, type Command, type Where } from './keys';
import { firstShot, largeOnes } from './pictures';
import type { Pigeon } from './pigeon';
import {
  answerable,
  behind,
  choices,
  inPart,
  looksBack,
  nextFilter,
  numbersOf,
  openThread,
  rowsOf,
  shownText,
  together,
  TOO_SOON_MS,
  written,
  type State,
} from './state';
import { textsOf } from './texts';
import { touchedByKey } from './use-looking';

/** The button for a key gets pressed with it, like under a finger. */
function sink(option: string) {
  rise();
  const button = [
    ...document.querySelectorAll<HTMLElement>(
      'main [data-option] .pressable:not([inert] *)',
    ),
  ].findLast(
    element =>
      element.closest<HTMLElement>('[data-option]')!.dataset.option === option,
  );
  button?.setAttribute('data-down', '');
}
function rise() {
  for (const element of document.querySelectorAll('.pressable[data-down]'))
    element.removeAttribute('data-down');
}

/** How far one press moves an enlarged picture. */
const MOVE = 80;

function whereIs(target: Element | null, state: State): Where {
  if (state.view.kind !== 'question') return state.view.kind;
  if (target?.closest(`#${LIST}`)) return 'list';
  if (looksBack(state)) return 'earlier';
  return target?.closest('[data-note]') ? 'note' : 'question';
}

/** With one text at a time: this answer is another one. */
function hidden(option: string, state: State): boolean {
  const thread = openThread(state);
  if (!thread) return false;
  const shown = shownText(state, thread);
  return (
    shown !== null &&
    option !== shown &&
    textsOf(thread.question).some(({ id }) => id === option)
  );
}

function kindOf(control: Element) {
  if (control.matches('input[type=range]')) return 'time';
  if (control.matches('[data-confirm]')) return 'confirm';
  return control.matches('[data-stop]') ? 'option' : 'control';
}

/** How far the pointer goes until it counts as used. */
const MOVED_PX = 12;

export function useKeys(
  pigeon: Pigeon,
  fullSize: RefObject<FullSizeHandle | null>,
) {
  // Before anything is painted: what one sees already has its keys.
  useLayoutEffect(() => {
    /** In full size: the letter of an option, or null for Cmd + Return. What one can't see there is shown first, the next press counts. */
    function answerInFull(asked: string | null, target: Element | null) {
      const state = pigeon.get();
      const { view } = state;
      const thread = openThread(state);
      if (!thread || view.kind !== 'full') return;
      const answers = answersFor(thread.question, view.shot);
      const open = view.answers === true;
      // Not to the picture or the list, where full size came from: there Return would do something else than answer.
      if (answers.back)
        return pigeon.dispatch({ type: 'focus', place: 'question' });
      const { several } = thread.question;
      const option =
        asked ?? (several ? null : (optionAt(target) ?? answers.meant));
      if (!open && (option === null || !canSee(answers, option))) {
        pigeon.dispatch({ type: 'show', view: { ...view, answers: true } });
        if (option !== null) requestAnimationFrame(() => showAnswer(option));
      } else if (
        option === null
          ? !several || !showUnseen()
          : !canSee(answers, option) && !showAnswer(option)
      )
        return;
      else if (option === null) pigeon.send(null);
      else pigeon.choose(option);
    }

    /** The answer that shows the key of Cmd + Return. In a small window its text may be further down, then it is shown first. */
    function take(meant: string | null, shown: string | null) {
      if (meant === null || (meant === shown && !showText())) return;
      sink(meant);
      pigeon.choose(meant);
    }

    /** false: nothing to do here, the browser may have the key. */
    function run(
      command: Command,
      where: Where,
      target: Element | null,
    ): boolean {
      const state = pigeon.get();
      const thread = openThread(state);
      const { view } = state;
      const place = where === 'list' ? 'list' : 'question';
      const move = (direction: Direction) =>
        moveToOption(
          direction,
          target,
          thread && choices(state, thread).recommended,
        );
      switch (command) {
        case 'next':
        case 'previous': {
          const by = command === 'next' ? 1 : -1;
          // The open question may be in another list. Then it goes on from the row that has the focus.
          const rows = rowsOf(state).map(row => row.number);
          const on = rows.indexOf(
            Number(target?.closest<HTMLElement>('[data-row]')?.dataset.row),
          );
          const other = on >= 0 && !rows.includes(state.selected ?? NaN);
          if (!other) pigeon.dispatch({ type: 'step', by, place });
          else if (rows[on + by] !== undefined)
            pigeon.dispatch({ type: 'select', number: rows[on + by]!, place });
          return true;
        }
        case 'first':
        case 'last': {
          const row = rowsOf(state).at(command === 'first' ? 0 : -1);
          if (row)
            pigeon.dispatch({ type: 'select', number: row.number, place });
          return true;
        }
        case 'toList':
          if (rowsOf(state).length > 0) {
            pigeon.setSidebar(true);
            pigeon.dispatch({ type: 'focus', place: 'list' });
          }
          return true;
        case 'toQuestion':
          if (where === 'list')
            pigeon.dispatch({ type: 'focus', place: 'question' });
          return true;
        case 'optionLeft':
          return move('left');
        case 'optionRight':
          return move('right');
        case 'optionUp':
          return move('up');
        case 'optionDown':
          return move('down');
        case 'take': {
          // From the list, while one looks back: not a click on the row either.
          if (looksBack(state)) return true;
          if (!thread || !answerable(state)) return false;
          if (view.kind === 'full') {
            answerInFull(null, target);
            return true;
          }
          const { several, parts } = thread.question;
          if (several || (parts.length > 0 && !inPart(state, thread))) {
            pigeon.send(null);
            return true;
          }
          // The same one that shows the key.
          const shown = shownText(state, thread);
          take(
            optionAt(target) ?? shown ?? choices(state, thread).recommended,
            shown,
          );
          return true;
        }
        case 'full':
        case 'look': {
          if (looksBack(state)) return true;
          if (!thread) return false;
          // The picture or text that has the focus, or whose answer has it.
          const own = target?.closest<HTMLElement>('[data-shot]')?.dataset.shot;
          const option = optionAt(target);
          const near =
            own !== undefined
              ? Number(own)
              : largeOnes(thread.question).findIndex(
                  shot => option !== null && shot.option?.id === option,
                );
          const shot =
            near >= 0
              ? near
              : firstShot(
                  thread.question,
                  undefined,
                  shownText(state, thread) ?? undefined,
                );
          if (shot < 0) return false;
          // What had the focus gets it back, so that one can write on.
          const from =
            own !== undefined
              ? 'picture'
              : target?.matches('body, #title, [data-row]')
                ? place
                : 'opener';
          pigeon.dispatch({ type: 'show', view: { kind: 'full', shot, from } });
          return true;
        }
        case 'left':
        case 'right': {
          if (!thread || view.kind !== 'full') return false;
          const count = largeOnes(thread.question).length;
          const shot =
            (view.shot + (command === 'right' ? 1 : count - 1)) % count;
          // An answer in the list that has the focus would still be the one meant.
          leaveAnswer(target);
          pigeon.dispatch({ type: 'show', view: { ...view, shot } });
          return true;
        }
        case 'play':
          return fullSize.current?.playOrPause() ?? false;
        case 'moveUp':
        case 'moveDown':
          if (moveInAnswers(command === 'moveUp' ? 'up' : 'down', target))
            return true;
          fullSize.current?.move(0, command === 'moveUp' ? MOVE : -MOVE);
          return true;
        case 'moveLeft':
        case 'moveRight':
          fullSize.current?.move(command === 'moveLeft' ? MOVE : -MOVE, 0);
          return true;
        case 'note':
          return focusNote();
        case 'leave':
          focusTitle();
          return true;
        case 'write':
          // It would send ticks nobody has looked at yet. So it only goes to the button that does.
          if (thread && together(state, thread)) focusSend();
          else pigeon.sendWritten();
          return true;
        case 'newLine':
          return false;
        case 'insertLine':
          // Unlike setting the value, Cmd + Z knows about it.
          document.execCommand('insertText', false, '\n');
          return true;
        case 'send': {
          // The words are all there is to send, or the button that sends several answers is the one that shows the key.
          if (
            !thread ||
            together(state, thread) ||
            choices(state, thread).options.length === 0
          ) {
            pigeon.sendWritten();
            return true;
          }
          if (!written(state, thread)) return true;
          const shown = shownText(state, thread);
          const meant = shown ?? choices(state, thread).recommended;
          // Nothing is recommended: the user has to say which one.
          if (meant === null) {
            moveToOption('down', null, null);
            // Pressed twice, the second one would take it. The same as after Return, see stray().
            typed = performance.now();
          } else take(meant, shown);
          return true;
        }
        case 'undo':
          // Also when all of it was deleted again: then the letters should come back.
          if (
            target?.id === NOTE &&
            (target as HTMLTextAreaElement).dataset.typed !== undefined
          )
            return false;
          pigeon.undoLast();
          return true;
        case 'filter':
        case 'inbox': {
          if (command === 'inbox' && state.filter === 'waiting') {
            if (!looksBack(state)) return false;
            pigeon.dispatch({ type: 'lookBack', on: false });
            return true;
          }
          const to = command === 'inbox' ? 'waiting' : nextFilter(state);
          const onTab = target?.closest('[role=tab]');
          pigeon.setSidebar(true);
          // The row that has the focus goes away.
          pigeon.dispatch({
            type: 'filter',
            to,
            place: where === 'list' && !onTab ? 'list' : undefined,
          });
          if (onTab) focusTab(to);
          return true;
        }
        case 'sidebar':
          keepPlace(() => pigeon.setSidebar(!state.settings.sidebarOpen));
          return true;
        case 'keys':
          pigeon.dispatch({ type: 'show', view: { kind: 'keys' } });
          return true;
        case 'settings':
          pigeon.dispatch({ type: 'show', view: { kind: 'settings' } });
          return true;
        case 'close':
          if (where === 'earlier') {
            pigeon.dispatch({ type: 'lookBack', on: false });
            return true;
          }
          // One step at a time.
          if (view.kind === 'full' && view.answers) {
            pigeon.dispatch({
              type: 'show',
              view: { ...view, answers: false },
            });
            return true;
          }
          pigeon.dispatch({ type: 'show', view: behind(view) });
          return true;
        case 'confirm':
          if (view.kind === 'confirm') pigeon.send(view.option);
          return true;
        case 'nothing':
          return true;
      }
    }

    /** true: it was one of ours. */
    function press(event: KeyboardEvent): boolean {
      const state = pigeon.get();
      const thread = openThread(state);
      const target = event.target instanceof Element ? event.target : null;
      // Space and Return press what has the focus, there they mean nothing else.
      if (
        target?.closest('[role=tab], [data-plain]') &&
        [' ', 'Enter'].includes(event.key) &&
        !event.metaKey &&
        !event.ctrlKey
      ) {
        // Still held down from before, like the Space that closed full size.
        if (event.repeat) event.preventDefault();
        return event.repeat;
      }
      const at = whereIs(target, state);
      // Without any text in the field, Cmd + arrows have nothing to move in there. They go through the questions.
      const free =
        at === 'note' &&
        target instanceof HTMLTextAreaElement &&
        target.value === '';
      const where =
        free &&
        (event.metaKey || event.ctrlKey) &&
        event.key.startsWith('Arrow')
          ? 'question'
          : at;
      const control = target?.closest(
        'button, a, summary, input[type=range], [role=switch], [role=checkbox]',
      );
      const asked = commandFor(event, {
        where,
        settings: state.settings,
        focused: control ? kindOf(control) : null,
        options:
          thread && answerable(state) ? choices(state, thread).options : [],
      });
      if (asked === null) return false;
      if (typeof asked === 'string') {
        if (!run(asked, where, target)) return false;
      } else if ('option' in asked && state.view.kind === 'full') {
        answerInFull(asked.option, target);
      } else if ('option' in asked && hidden(asked.option, state)) {
        // Shown first, the next press counts, as in full size.
        pigeon.dispatch({
          type: 'read',
          number: thread!.number,
          option: asked.option,
        });
        if (optionAt(target)) goToText(asked.option);
        requestAnimationFrame(showText);
      } else if (
        'option' in asked &&
        thread &&
        asked.option === shownText(state, thread) &&
        !showText()
      ) {
        // It was too far down to be read. The next press counts.
      } else if ('option' in asked) {
        sink(asked.option);
        pigeon.choose(asked.option);
      } else if ('missing' in asked) {
        const { view } = state;
        if (view.kind === 'confirm') {
          const refused = {
            missing: asked.missing,
            count: (view.refused?.count ?? 0) + 1,
          };
          pigeon.dispatch({ type: 'show', view: { ...view, refused } });
        }
      } else {
        const number = numbersOf(state)[asked.go - 1];
        const there = rowsOf(state).some(row => row.number === number);
        if (number !== undefined && there)
          pigeon.dispatch({
            type: 'select',
            number,
            place: where === 'list' ? 'list' : 'question',
          });
      }
      event.preventDefault();
      return true;
    }

    /** When the last character went into the note field. */
    let typed = -Infinity;
    let typedIn: EventTarget | null = null;
    /** What had the focus when the key went down. */
    let began: EventTarget | null = null;
    /** The rest of a sentence whose note field went away while it was written. As keys it would answer the next question, or stand in its field. */
    function stray({
      key,
      target,
      timeStamp,
      metaKey,
      ctrlKey,
      repeat,
    }: KeyboardEvent): boolean {
      if (['Shift', 'Meta', 'Control', 'Alt', 'Backspace'].includes(key))
        return false;
      const character = key.length === 1 && !metaKey && !ctrlKey;
      const inNote =
        target instanceof Element && target.closest('[data-note]') !== null;
      // Still held down from the question before, or from full size.
      const kept = repeat && character && inNote && target !== began;
      if (!repeat) began = target;
      if (kept) return true;
      const goesOn =
        !(inNote && target === typedIn) &&
        timeStamp - typed < TOO_SOON_MS &&
        (character || key === 'Enter');
      if (inNote && !goesOn) typedIn = target;
      // Who expected a new line writes on after Return.
      const sends = inNote && key === 'Enter' && !metaKey && !ctrlKey;
      typed = goesOn || (inNote && character) || sends ? timeStamp : -Infinity;
      return goesOn;
    }

    const root = document.documentElement;
    let held: Hold = 'off';
    let timer = 0;
    function onHold(event: HoldEvent) {
      const next = hold(held, event);
      if (next === held) return;
      if ((next === 'off') !== (held === 'off'))
        pigeon.dispatch({ type: 'hold', on: next !== 'off' });
      held = next;
      clearTimeout(timer);
      if (held === 'waiting')
        timer = window.setTimeout(() => onHold({ type: 'time' }), HOLD_MS);
      root.toggleAttribute('data-cmd', held === 'shown');
    }

    /** Who shows the focus, see app.css: with the pointer nobody has to look for it. */
    let moved = 0;
    function showFocus(keys: boolean) {
      moved = 0;
      root.toggleAttribute('data-keys', keys);
      root.toggleAttribute('data-pointer', !keys);
    }

    function onKeyDown(event: KeyboardEvent) {
      showFocus(true);
      const lost = stray(event);
      if (lost) event.preventDefault();
      else touchedByKey(pigeon, event);
      const ours = lost || press(event);
      const { key, metaKey, ctrlKey, altKey, shiftKey } = event;
      onHold({ type: 'down', key, ours, metaKey, ctrlKey, altKey, shiftKey });
    }
    const onLost = () => {
      rise();
      onHold({ type: 'lost' });
    };
    function onPointer(event: PointerEvent) {
      if (event.type === 'pointerdown') {
        showFocus(false);
        typed = -Infinity;
      } else {
        // Not when somebody only bumps into the table.
        moved += Math.hypot(event.movementX, event.movementY);
        if (moved > MOVED_PX && !root.hasAttribute('data-pointer'))
          showFocus(false);
      }
      // Cmd was let go while another app had the keyboard.
      if (!event.metaKey && !event.ctrlKey) onLost();
    }

    // Before the dialogs' own handling, so that every key is decided in one place.
    const stop = new AbortController();
    const options = { capture: true, signal: stop.signal };
    // First, so that no key meets an answer that still waits for the end of a press.
    stayWhilePressed(stop.signal);
    window.addEventListener('keydown', onKeyDown, options);
    window.addEventListener(
      'keyup',
      event => {
        rise();
        onHold({ type: 'up', key: event.key });
      },
      options,
    );
    window.addEventListener('pointerdown', onPointer, options);
    window.addEventListener('pointermove', onPointer, options);
    window.addEventListener('contextmenu', onLost, options);
    // Not capture: a blur inside the page isn't the window's.
    window.addEventListener('blur', onLost, { signal: stop.signal });
    document.addEventListener('visibilitychange', onLost, options);
    return () => {
      stop.abort();
      onLost();
    };
  }, [pigeon, fullSize]);
}
