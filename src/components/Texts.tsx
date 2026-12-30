import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

import { usePigeon } from '../context';
import { textsOf, type TextOption } from '../texts';
import type { Question } from '../types.gen';
import type { TextPlan } from '../use-text-plan';
import { AnswerButton } from './AnswerButton';
import { useNoted } from './Noted';

type Props = {
  question: Question;
  plan: TextPlan | undefined;
  /** The option that Cmd + Return would take. */
  meant: string | null;
  /** Already answered, with this one. Then it is marked, and nothing can be chosen. */
  taken?: string | null;
  ref: RefObject<HTMLElement | null>;
};

/** Answers that are texts, side by side like pictures: the text, what the session says about it, its button. All level across a row. */
export function Texts({ question, plan, meant, taken, ref }: Props) {
  const { pigeon, state } = usePigeon();
  const noted = useNoted();
  return (
    <ul
      ref={ul => void (ref.current = ul)}
      aria-label="Texts"
      // use-text-plan.ts knows these margins.
      className="mt-5 mb-2 grid gap-x-5"
      style={
        plan && {
          gridTemplateColumns: `repeat(${plan.columns}, minmax(0, 40rem))`,
        }
      }
    >
      {textsOf(question).map((option, i) => {
        const recommended =
          taken === undefined && option.id === question.recommend?.option;
        const yours = option.id === taken;
        return (
          <li
            key={option.id}
            data-option={option.id}
            className={`row-span-2 grid min-w-0 grid-rows-subgrid ${plan && i >= plan.columns ? 'pt-4' : ''}`}
          >
            <Tile
              option={option}
              shot={i}
              height={plan?.height}
              ring={
                recommended
                  ? 'outline-3 outline-offset-3 outline-recommend'
                  : yours
                    ? 'outline-3 outline-offset-3 outline-answered'
                    : ''
              }
              onOpen={from =>
                pigeon.dispatch({
                  type: 'show',
                  view: { kind: 'full', shot: i, from },
                })
              }
            />
            <div
              data-caption
              className="flex flex-col items-start justify-between gap-2 self-stretch pt-3"
            >
              <div className="min-w-0 wrap-break-word">
                <p className="flex flex-wrap gap-x-[9px]">
                  <b className="font-bold">
                    {option.id === 'today' ? 'Today' : option.id}
                  </b>
                  {recommended && (
                    <span className="font-bold text-recommend">
                      Recommended
                    </span>
                  )}
                  {yours && (
                    <span className="font-bold text-answered">
                      You chose this
                    </span>
                  )}
                </p>
                {option.explanation && (
                  <p className="text-pretty text-muted-foreground">
                    {option.explanation}
                  </p>
                )}
              </div>
              {taken === undefined && (
                <AnswerButton
                  option={option}
                  recommended={recommended}
                  meant={option.id === meant}
                  settings={state.settings}
                  noted={noted}
                  onChoose={id => pigeon.choose(id)}
                />
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

type TileProps = {
  option: TextOption;
  shot: number;
  height: number | undefined;
  ring: string;
  onOpen: (from: 'picture' | 'question') => void;
};

function Tile({ option, shot, height, ring, onOpen }: TileProps) {
  const text = useRef<HTMLParagraphElement>(null);
  const [goesOn, setGoesOn] = useState(false);
  useLayoutEffect(() => {
    const p = text.current!;
    const measure = () => setGoesOn(p.scrollHeight > p.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(p);
    return () => observer.disconnect();
  }, [option.text, height]);

  const name = option.id === 'today' ? "today's" : option.id;
  return (
    // The text itself is no button, so that screen readers can go through it. The button lies over all of it.
    <div
      data-text
      data-goes-on={goesOn || undefined}
      className={`text-tile ringed relative min-w-0 rounded-picture bg-muted ${ring}`}
    >
      <p
        ref={text}
        className="overflow-hidden px-4 py-3.5 wrap-break-word whitespace-pre-line [unicode-bidi:plaintext]"
        style={{ maxHeight: height }}
      >
        {option.text}
      </p>
      <button
        type="button"
        data-stop={option.id}
        data-shot={shot}
        // The glow goes around the ring, so that both are seen.
        className={`pressable absolute inset-0 flex w-full cursor-zoom-in items-end justify-center rounded-picture pb-3 ${ring && 'outline-offset-6'}`}
        // A click with the keyboard has no count.
        onClick={event => onOpen(event.detail === 0 ? 'picture' : 'question')}
      >
        <span
          className={
            goesOn
              ? 'rounded-button bg-secondary px-3 py-1 font-semibold'
              : 'sr-only'
          }
        >
          Read all of {name}
        </span>
      </button>
    </div>
  );
}
