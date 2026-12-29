import { useLayoutEffect, useRef, useState, type FocusEvent } from 'react';

import { Button } from '@/components/ui/button';

import { usePigeon } from '../context';
import { optionAt, showUnseen, watchSeen } from '../focus';
import { answersFor } from '../full-size';
import { ariaKeys, caps } from '../keys';
import { largeOnes } from '../pictures';
import { draftOf, type View } from '../state';
import type { Thread } from '../types.gen';
import { AnswerButton } from './AnswerButton';
import { Edge } from './Edge';
import { MoreIcon } from './Icons';
import { Key } from './Key';
import { Rows } from './Rows';

const LIST = 'full-size-answers';

type Props = { thread: Thread; view: Extract<View, { kind: 'full' }> };

/** What can be answered from here: the picture one sees with one button, everything else in a list. Two parts of the grid of FullSize. */
export function FullSizeAnswers({ thread, view }: Props) {
  const { pigeon, state } = usePigeon();
  const { settings } = state;
  const { question } = thread;
  const { options, recommend, several } = question;
  const { near, list, meant, back } = answersFor(question, view.shot);
  const open = list && view.answers === true;
  const recommended = several ? null : (recommend?.option ?? null);
  const { ticked } = draftOf(state, thread);

  // The button changes with the picture. As wide as the widest of them, so nothing moves while one goes through.
  const all = list
    ? [
        ...new Set(
          largeOnes(question).flatMap((_, i) => answersFor(question, i).near),
        ),
      ]
    : [];

  // The one with the focus is the one meant, as in the question. use-keys.ts does the same.
  const [focused, setFocused] = useState<string | null>(null);
  const now = focused ?? meant;
  const following = {
    // The button of the picture is another answer with the next picture, and stays the one meant.
    onFocus: ({ target }: FocusEvent) =>
      setFocused(
        !list || panel.current?.contains(target) ? optionAt(target) : null,
      ),
    onBlur: () => setFocused(null),
  };

  const toggle = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  // Opened by a key, the list itself gets the focus, so that the next key counts and Tab goes on into it.
  useLayoutEffect(() => {
    if (!open) return;
    const before = document.activeElement;
    if (before !== toggle.current)
      panel.current?.focus({ preventScroll: true });
    const stop = watchSeen(panel.current!);
    return () => {
      stop();
      setFocused(null);
      if (
        before instanceof HTMLElement &&
        before.isConnected &&
        (document.activeElement === document.body ||
          panel.current?.contains(document.activeElement))
      )
        before.focus();
    };
  }, [open]);

  return (
    <div className="contents" {...following}>
      <div
        role="group"
        aria-label="Answers"
        className="fades ml-auto flex max-w-full shrink-0 flex-wrap items-center justify-end gap-2"
      >
        {back && (
          <Button
            onClick={() =>
              pigeon.dispatch({ type: 'focus', place: 'question' })
            }
            aria-keyshortcuts={ariaKeys('take', settings)}
            className="pr-2.5 small:pr-2"
          >
            {options.length === 0 && question.parts.length === 0
              ? 'Write an answer'
              : 'Answer in the question'}
            <Key caps={caps('take', settings)} />
          </Button>
        )}
        <div
          className={
            list
              ? 'grid max-w-full justify-items-end *:[grid-area:1/1] empty:hidden'
              : 'contents'
          }
        >
          {all.map(option => (
            <div key={option.id} aria-hidden className="invisible max-w-full">
              <AnswerButton
                option={option}
                recommended={false}
                meant
                className="max-w-full"
              />
            </div>
          ))}
          {near.map(option => (
            // The same button for every picture, so it keeps the focus.
            <div
              key={list ? 'shown' : option.id}
              data-option={option.id}
              className="max-w-full"
            >
              <AnswerButton
                option={option}
                recommended={option.id === recommended}
                meant={option.id === now}
                className="max-w-full"
              />
            </div>
          ))}
        </div>
        {list && (
          <Button
            ref={toggle}
            aria-expanded={open}
            aria-controls={open ? LIST : undefined}
            aria-keyshortcuts={
              !meant && !open ? ariaKeys('take', settings) : undefined
            }
            className="gap-1.5 pr-3 small:pr-2.5"
            onClick={() =>
              pigeon.dispatch({
                type: 'show',
                view: { ...view, answers: !open },
              })
            }
          >
            All answers
            {!meant && (
              <span className={open ? 'invisible' : undefined}>
                <Key caps={caps('take', settings)} />
              </span>
            )}
            <MoreIcon
              className={`size-4 ${open ? 'rotate-90' : '-rotate-90'}`}
            />
          </Button>
        )}
      </div>
      {open && (
        <div
          ref={panel}
          id={LIST}
          role="group"
          aria-label="All answers"
          tabIndex={-1}
          data-all-answers
          className="glides scrolls absolute right-4 bottom-full z-10 max-h-(--room) w-[min(26rem,calc(100%-2rem))] overflow-y-auto rounded-dialog bg-muted px-4 pt-4 [box-shadow:var(--shadow-toast)] outline-none [--edge:var(--muted)]"
        >
          <Edge side="top" />
          <p className="font-bold">{question.title}</p>
          {recommend && (
            <p>
              <b className="font-bold text-recommend">{recommend.short}</b>{' '}
              {recommend.reason}
            </p>
          )}
          <Rows
            label="All answers"
            // Under the pictures the captions say what an answer is, here they do as well.
            options={options.map(option => ({
              ...option,
              explanation: option.explanation ?? option.caption,
            }))}
            recommended={recommended}
            meant={now}
            ticked={several ? ticked : undefined}
            onCard
          />
          {several && (
            <Button
              data-send
              variant="default"
              className="mb-4 pr-2.5"
              aria-keyshortcuts={ariaKeys('take', settings)}
              onClick={() => showUnseen() && pigeon.send(null)}
            >
              {ticked.length > 0
                ? `Send ${ticked.length} of ${options.length}`
                : 'None of them'}
              <Key caps={caps('take', settings)} />
            </Button>
          )}
          <Edge side="bottom" />
        </div>
      )}
    </div>
  );
}
