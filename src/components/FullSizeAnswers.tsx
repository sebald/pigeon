import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
} from 'react';

import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';

import { usePigeon } from '../context';
import { optionAt, showUnseen, watchSeen } from '../focus';
import { answersFor } from '../full-size';
import { useFocused } from '../key-room';
import { ariaKeys, caps, whereOf } from '../keys';
import { largeOnes } from '../pictures';
import { draftOf, type View } from '../state';
import { sendWords } from '../text';
import type { Thread } from '../types.gen';
import { AnswerButton } from './AnswerButton';
import { Edge } from './Edge';
import { MoreIcon } from './Icons';
import { KeyedButton } from './KeyedButton';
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
  const [focused, setFocused] = useFocused();
  const now = focused ?? meant;
  const following = {
    // The button of the picture is another answer with the next picture, and stays the one meant.
    onFocus: ({ target }: FocusEvent) =>
      setFocused(
        !list || panel.current?.contains(target) ? optionAt(target) : null,
      ),
    onBlur: () => setFocused(null),
  };

  const host = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [panelEl, setPanelEl] = useState<HTMLDivElement | null>(null);
  const assignPanel = useCallback((node: HTMLDivElement | null) => {
    panel.current = node;
    setPanelEl(node);
  }, []);

  // Tracks which options have scrolled into view while the list is open.
  useLayoutEffect(() => {
    if (!open || !panelEl) return;
    const stop = watchSeen(panelEl);
    return () => {
      stop();
      setFocused(null);
    };
  }, [open, panelEl, setFocused]);

  return (
    <Popover
      open={open}
      onOpenChange={(next, details) => {
        // Esc is handled by keys.ts, and Picker/Zoom clicks keep the list open.
        if (details.reason === 'trigger-press') {
          pigeon.dispatch({
            type: 'show',
            view: { ...view, answers: next },
          });
        }
      }}
    >
      <div ref={host} className="contents" {...following}>
        <div
          role="group"
          aria-label="Answers"
          data-full-answers
          className="fades ml-auto flex max-w-full shrink-0 flex-wrap items-center justify-end gap-2"
        >
          {back && (
            <Button
              size="tight"
              onClick={() =>
                pigeon.dispatch({ type: 'focus', place: 'question' })
              }
              keys={caps('take', settings)}
              aria-keyshortcuts={ariaKeys('take', settings)}
            >
              {options.length === 0 && question.parts.length === 0
                ? 'Write an answer'
                : 'Answer in the question'}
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
                <AnswerButton full option={option} recommended={false} meant />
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
                  full
                  option={option}
                  recommended={option.id === recommended}
                  meant={option.id === now}
                />
              </div>
            ))}
          </div>
          {list && (
            <PopoverTrigger
              ref={toggle}
              nativeButton
              render={
                <Button
                  size="tight"
                  after={
                    <MoreIcon
                      className={`size-4 ${open ? 'rotate-90' : '-rotate-90'}`}
                    />
                  }
                  aria-keyshortcuts={
                    !meant && !open ? ariaKeys('take', settings) : undefined
                  }
                  keys={meant || open ? [] : caps('take', settings)}
                />
              }
            >
              All answers
            </PopoverTrigger>
          )}
        </div>
        {list && (
          <PopoverContent
            ref={assignPanel}
            id={LIST}
            container={host}
            side="top"
            align="end"
            sideOffset={8}
            role="group"
            aria-label="All answers"
            data-all-answers
            initialFocus={() =>
              document.activeElement === toggle.current ? false : panel.current
            }
            className="glides scrolls max-h-(--room) w-[min(26rem,calc(100vw-2rem))] overflow-y-auto px-4 pt-4 pb-0 [--edge:var(--muted)]"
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
              <KeyedButton
                data-send
                variant="default"
                size="tight"
                className="mb-4 w-max"
                words={sendWords(question, ticked.length)}
                keys={caps('take', settings)}
                where={whereOf('take')}
                works="always"
                aria-keyshortcuts={ariaKeys('take', settings)}
                onClick={() => showUnseen() && pigeon.send(null)}
              />
            )}
            <Edge side="bottom" />
          </PopoverContent>
        )}
      </div>
    </Popover>
  );
}
