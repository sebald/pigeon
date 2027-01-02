import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Popover, PopoverContent } from '@/components/ui/popover';

import { usePigeon } from '../context';
import { optionAt, showUnseen, watchSeen } from '../focus';
import { answersFor } from '../full-size';
import { useFocused } from '../key-room';
import { ariaKeys, caps, whereOf } from '../keys';
import { largeOnes } from '../pictures';
import { draftOf, sendRecommended, type View } from '../state';
import { sendWords } from '../text';
import type { Thread } from '../types.gen';
import { AnswerButton } from './AnswerButton';
import { Edge } from './Edge';
import { MoreIcon } from './Icons';
import { KeyedButton } from './KeyedButton';
import { ChecklistRows, ChoiceRows } from './Rows';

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
  const draft = draftOf(state, thread);
  const { ticked } = draft;

  // The button changes with the picture. As wide as the widest of them, so nothing moves while one goes through.
  const all = list
    ? [
        ...new Set(
          largeOnes(question).flatMap((_, i) => answersFor(question, i).near),
        ),
      ]
    : [];

  // Under the pictures the captions say what an answer is, in the list they do as well.
  const described = options.map(option => ({
    ...option,
    explanation: option.explanation ?? option.caption,
  }));

  // The one with the focus is the one meant, as in the question. use-keys.ts does the same.
  const [focused, setFocused] = useFocused();
  const now = focused ?? meant;
  const following = {
    // The button of the picture is another answer with the next picture, and stays the one meant.
    // Not the event's target: the popover passes the focus on from guards of its own, whose event arrives last.
    onFocus: () => {
      const on = document.activeElement;
      setFocused(!list || panel?.contains(on) ? optionAt(on) : null);
    },
    onBlur: () => setFocused(null),
  };

  const toggle = useRef<HTMLButtonElement>(null);
  // In state: the popover puts it into the page a moment after it is opened.
  const [panel, setPanel] = useState<HTMLDivElement | null>(null);
  // Where the list stands: on the upper edge of the bar, so it never covers a button there.
  const spot = useRef<HTMLDivElement>(null);
  // Opened by a key, the list itself gets the focus, so that the next key counts and Tab goes on into it.
  useLayoutEffect(() => {
    if (!open || !panel) return;
    const before = document.activeElement;
    if (before !== toggle.current) panel.focus({ preventScroll: true });
    const stop = watchSeen(panel);
    return () => {
      stop();
      setFocused(null);
      // Not right away: React would put the focus back into the list, which leaves the page a moment later.
      queueMicrotask(() => {
        if (
          before instanceof HTMLElement &&
          before.isConnected &&
          (document.activeElement === document.body ||
            panel.contains(document.activeElement))
        )
          before.focus();
      });
    };
  }, [open, panel, setFocused]);

  // The popover puts helpers for Tab around the list. In Safari and the Mac's web view they are buttons
  // without a name, elsewhere it hides them itself. CSS can't: Tab still needs them.
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const hide = () => {
      for (const helper of host.current!.querySelectorAll(
        '[data-base-ui-focus-guard]:not([aria-hidden])',
      ))
        helper.setAttribute('aria-hidden', 'true');
    };
    // The popover shows each of them again right after it has added it, so that counts too.
    const added = new MutationObserver(hide);
    added.observe(host.current!, {
      childList: true,
      subtree: true,
      attributeFilter: ['aria-hidden'],
    });
    return () => added.disconnect();
  }, []);

  return (
    // Only the button, keys.ts and a click on the picture or text open and close it, so nothing the popover asks for is followed.
    <Popover open={open}>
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
            // Not a PopoverTrigger: that brings its own order for Tab, which only leaves the list by closing it.
            <Button
              ref={toggle}
              size="tight"
              after={
                <MoreIcon
                  className={`size-4 ${open ? 'rotate-90' : '-rotate-90'}`}
                />
              }
              aria-expanded={open}
              aria-controls={open ? LIST : undefined}
              aria-keyshortcuts={
                !meant && !open ? ariaKeys('take', settings) : undefined
              }
              keys={meant || open ? [] : caps('take', settings)}
              onClick={() =>
                pigeon.dispatch({
                  type: 'show',
                  view: { ...view, answers: !open },
                })
              }
            >
              All answers
            </Button>
          )}
        </div>
        {/* Out of the flow, or what the popover adds would be one more item of the bar. */}
        <div ref={spot} className="absolute inset-x-4 top-0" />
        {list && (
          <PopoverContent
            ref={setPanel}
            id={LIST}
            container={spot}
            anchor={spot}
            side="top"
            align="end"
            sideOffset={0}
            role="group"
            aria-label="All answers"
            data-all-answers
            // The focus is ours, see the effect above: the popover can't give it back to the dialog itself.
            initialFocus={false}
            finalFocus={false}
            className="glides scrolls max-h-(--room) w-[min(26rem,var(--anchor-width))] overflow-y-auto px-4 pt-4 pb-0 [--edge:var(--muted)]"
          >
            <Edge side="top" />
            <p className="font-bold">{question.title}</p>
            {recommend && (
              <p>
                <b className="font-bold text-recommend">{recommend.short}</b>{' '}
                {recommend.reason}
              </p>
            )}
            {several ? (
              <ChecklistRows
                label="All answers"
                options={described}
                ticked={ticked}
                surface="card"
              />
            ) : (
              <ChoiceRows
                label="All answers"
                options={described}
                recommended={recommended}
                meant={now}
                surface="card"
              />
            )}
            {several && (
              <KeyedButton
                data-send
                variant={
                  sendRecommended(question, draft) ? 'default' : 'strong'
                }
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
