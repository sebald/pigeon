import { useLayoutEffect, useRef, useState } from 'react';

import {
  Questionnaire,
  QuestionnaireItem,
  QuestionnaireTitle,
} from '@/components/ui/questionnaire';

import { usePigeon } from '../context';
import { draftOf } from '../state';
import { createSteps } from '../steps';
import { partWords } from '../text';
import type { Thread } from '../types.gen';
import { CheckIcon } from './Icons';
import { ChoiceRows } from './Rows';

/**
 * A few questions that belong together, one at a time. The open one is a card:
 * the question and right below it its answers. The others are one line each,
 * above and below it, and keep their answers. How one follows the other: steps.ts
 */
export function Parts({
  thread,
  meant,
}: {
  thread: Thread;
  meant: string | null;
}) {
  const { pigeon, state } = usePigeon();
  const { parts, open } = draftOf(state, thread);
  const asked = thread.question.parts;
  const box = useRef<HTMLDivElement>(null);
  const [steps] = useState(createSteps);

  useLayoutEffect(() => steps.show(box.current!, open), [steps, open]);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(() => steps.measure());
    for (const element of box.current!.querySelectorAll(
      '[data-head], [data-panel] > *',
    ))
      observer.observe(element);
    return () => observer.disconnect();
  }, [steps]);

  return (
    <Questionnaire ref={box} className="mt-4 mb-2">
      {asked.map((_, i) => (
        <span
          key={i}
          data-card
          data-open={i === open || undefined}
          aria-hidden
          className="absolute inset-x-0 top-0 rounded-dialog bg-muted"
        />
      ))}
      <span data-goal aria-hidden className="invisible absolute inset-x-0" />
      <ol className="relative">
        {asked.map((part, i) => {
          const answer = parts[i];
          const now = i === open;
          return (
            <QuestionnaireItem key={i} data-part={i}>
              {/* Room around the line: 4 px for the glow of the open card and 2 px more, so its background under the pointer touches neither. */}
              <h2
                data-head
                data-part-now={now || undefined}
                tabIndex={-1}
                className="py-1.5"
              >
                <button
                  type="button"
                  data-heavy
                  disabled={!answer && !now}
                  // Open already, and one is always open.
                  tabIndex={now ? -1 : undefined}
                  aria-disabled={now || undefined}
                  aria-expanded={now}
                  aria-controls={`part-${i}`}
                  className={`group flex min-h-9 w-full items-center gap-x-3 rounded-dialog px-4 py-1 text-left disabled:cursor-default ${now ? 'cursor-default!' : 'pressable'} ${answer && !now ? 'hover:bg-muted' : ''}`}
                  onClick={() =>
                    !now && pigeon.dispatch({ type: 'openPart', part: i })
                  }
                >
                  <span
                    aria-hidden
                    data-on={answer ? true : undefined}
                    className="tick-box grid w-5 shrink-0 place-items-center *:col-start-1 *:row-start-1"
                  >
                    <span
                      className={`tick-number font-heading text-dialog font-semibold ${now ? '' : 'text-muted-foreground'}`}
                    >
                      {i + 1}
                    </span>
                    <CheckIcon className="draws size-4.5 text-answered" />
                  </span>
                  <span className="grid min-w-0 flex-1 items-baseline gap-x-3 @min-[36rem]:grid-cols-[fit-content(65%)_minmax(0,1fr)]">
                    <QuestionnaireTitle
                      data-title
                      className={`part-title ${now ? '' : 'text-muted-foreground'} ${now && !answer ? '@max-[36rem]:translate-y-[0.6em]' : ''}`}
                    >
                      {part.title}
                    </QuestionnaireTitle>
                    {/* Every answer it could get already has its room, so nothing moves when one comes. */}
                    <span className="grid font-semibold *:col-start-1 *:row-start-1">
                      {part.options.map(({ id, button }) => (
                        <span key={id} aria-hidden className="invisible">
                          {button}
                        </span>
                      ))}
                      {answer && (
                        <span
                          key={partWords(part, answer)}
                          title={answer.note ?? undefined}
                          className={`glides ${now ? '' : 'text-muted-foreground'} ${answer.note ? 'line-clamp-2' : ''}`}
                        >
                          {partWords(part, answer)}
                        </span>
                      )}
                    </span>
                  </span>
                  <span
                    className={`text-small text-muted-foreground ${answer && !now ? 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100' : 'invisible'}`}
                  >
                    Change
                  </span>
                </button>
              </h2>
              <div id={`part-${i}`} data-panel inert={!now}>
                <div className="flow-root px-4 pb-4">
                  {part.context && <p className="-mt-1 pl-8">{part.context}</p>}
                  <ChoiceRows
                    label={part.title}
                    options={part.options}
                    recommended={part.recommend.option}
                    meant={now ? meant : null}
                    given={answer?.option}
                    waits={!now}
                    surface="card"
                  />
                  <p className="pl-8">
                    <b className="font-bold text-recommend">
                      {part.recommend.short}
                    </b>{' '}
                    {part.recommend.reason}
                  </p>
                </div>
              </div>
            </QuestionnaireItem>
          );
        })}
      </ol>
      <div data-panel inert={open < asked.length} className="relative">
        <div className="flow-root px-4 pt-4">
          <h2 className="font-heading text-dialog font-semibold">
            That&apos;s all {asked.length}
          </h2>
          <p>Have a last look at your answers. Nothing is sent yet.</p>
        </div>
      </div>
    </Questionnaire>
  );
}
