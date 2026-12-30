import type { RefObject } from 'react';

import { usePigeon } from '../context';
import { written } from '../state';
import { textsOf } from '../texts';
import type { Thread } from '../types.gen';
import { AnswerButton } from './AnswerButton';
import { Edge } from './Edge';

type Props = {
  thread: Thread;
  /** The option whose text can be read right now. */
  shown: string;
  height: number | undefined;
  /** The option that Cmd + Return would take. */
  meant: string | null;
  /** Already answered, with this one. Then it is marked, and nothing can be chosen. */
  taken?: string | null;
  ref: RefObject<HTMLElement | null>;
};

const READING =
  'box-content max-w-[52ch] px-6 pt-5 pb-4 wrap-break-word whitespace-pre-line [unicode-bidi:plaintext] narrow:px-4';

/** Answers that are texts, one at a time: their names, and beside them one whole text with its button. */
export function OneText({ thread, shown, height, meant, taken, ref }: Props) {
  const { pigeon, state } = usePigeon();
  const { number, question } = thread;
  const noted = written(state, thread);
  const texts = textsOf(question);
  const option = texts.find(({ id }) => id === shown)!;
  const best = taken === undefined ? question.recommend?.option : undefined;
  const read = (id: string) =>
    id !== shown && pigeon.dispatch({ type: 'read', number, option: id });

  return (
    <section
      ref={section => void (ref.current = section)}
      aria-label="Texts"
      className="@container mt-5 mb-2 max-w-[64rem]"
    >
      {/* By the size of the text, not of the window: with large text they stand below each other sooner. */}
      <div className="grid items-start gap-4 @min-[36rem]:grid-cols-[minmax(11rem,17rem)_minmax(0,1fr)]">
        <ul className="grid min-w-0 gap-1.5">
          {texts.map(({ id, explanation }, i) => (
            <li key={id} data-option={id} className="min-w-0">
              <button
                type="button"
                data-stop={id}
                data-shot={i}
                aria-current={id === shown ? 'true' : undefined}
                // One stop for Tab, the arrows go through them. Otherwise Tab would change the text on the way to its button.
                tabIndex={id === shown ? 0 : -1}
                className={`block w-full rounded-field px-4 py-2.5 text-left ${id === shown ? 'bg-secondary' : 'hover:bg-muted'}`}
                onFocus={() => read(id)}
                // Safari doesn't focus what is clicked.
                onClick={event => event.currentTarget.focus()}
                onKeyDown={event => {
                  if (event.key !== ' ' || event.repeat) return;
                  // As with a picture that has the focus.
                  event.preventDefault();
                  pigeon.dispatch({
                    type: 'show',
                    view: { kind: 'full', shot: i, from: 'picture' },
                  });
                }}
              >
                <span className="flex flex-wrap gap-x-[9px]">
                  <b className="font-bold">{id === 'today' ? 'Today' : id}</b>
                  {id === best && (
                    <span className="font-bold text-recommend">
                      Recommended
                    </span>
                  )}
                  {id === taken && (
                    <span className="font-bold text-answered">
                      You chose this
                    </span>
                  )}
                </span>
                {explanation && (
                  <span className="block text-pretty text-muted-foreground">
                    {explanation}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
        <div
          data-option={shown}
          className="grid min-w-0 grid-rows-[minmax(0,1fr)_auto] overflow-hidden rounded-picture bg-muted wide:max-h-(--room)"
          style={
            { '--room': `max(16rem, ${height ?? 0}px)` } as React.CSSProperties
          }
        >
          {/* As high as the longest one needs, so the button stays where it is. */}
          <div
            aria-hidden
            className="invisible grid min-h-0 overflow-hidden [grid-area:1/1] narrow:hidden"
          >
            {texts.map(({ id, text }) => (
              <p key={id} className={`${READING} [grid-area:1/1]`}>
                {text}
              </p>
            ))}
          </div>
          <div
            // Another text is another element: it starts at its top, also while the one before still scrolls.
            key={shown}
            role="region"
            aria-label={`Text ${shown === 'today' ? 'of today' : shown}`}
            tabIndex={0}
            data-reading
            className="scrolls relative min-h-0 overflow-y-auto rounded-picture -outline-offset-4! [--edge:var(--muted)] [grid-area:1/1] narrow:overflow-visible"
          >
            <Edge side="top" className="narrow:hidden" />
            <p className={READING}>{option.text}</p>
            <Edge side="bottom" className="narrow:hidden" />
          </div>
          {taken === undefined && (
            <div className="relative z-20 flex px-5 pt-2 pb-4 narrow:px-4">
              <AnswerButton
                option={option}
                recommended={shown === best}
                meant={shown === meant}
                settings={state.settings}
                noted={noted}
                onChoose={id => pigeon.choose(id)}
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
