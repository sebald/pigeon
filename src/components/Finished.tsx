import { useRef } from 'react';

import { Button } from '@/components/ui/button';

import { usePigeon } from '../context';
import { CONTEXT } from '../focus';
import { shots } from '../pictures';
import { shownText } from '../state';
import { answerLine } from '../text';
import { textsOf } from '../texts';
import type { Thread } from '../types.gen';
import { usePlan } from '../use-plan';
import { useTextPlan } from '../use-text-plan';
import { Edge } from './Edge';
import { Details, Draft, Facts } from './Extras';
import { CheckIcon } from './Icons';
import { OneText } from './OneText';
import { Opener } from './Opener';
import { Pickup } from './Pickup';
import { Pictures } from './Pictures';
import { Texts } from './Texts';
import { Title } from './Title';

/** A question that has its answer: to look at, nothing can be chosen any more. */
export function Finished({ thread }: { thread: Thread }) {
  const { pigeon, state } = usePigeon();
  const { question, answer, listening } = thread;
  const stuck = state.inbox!.notPickedUp.some(t => t.number === thread.number);
  const pictures = shots(question);
  const inWords = question.options.filter(
    option => !option.media && !option.text,
  );
  const taken = [answer?.option, ...(answer?.options ?? [])];
  const texts = textsOf(question);
  const { plan, page, above, list, below } = usePlan(
    pictures.map(shot => shot.media),
  );
  const shown = shownText(state, thread);
  const tiles = useRef<HTMLElement>(null);
  const textPlan = useTextPlan(
    { page, above, list: tiles, below },
    shown ? 1 : texts.length,
  );

  return (
    <div
      ref={page}
      data-page
      className="scrolls min-h-0 flex-1 overflow-y-auto px-10 pb-8 small:px-5 narrow:overflow-visible"
    >
      <Edge side="top" className="narrow:hidden" />
      <div ref={above} className="flow-root">
        <Title cameBack={thread.rounds.length > 0}>{question.title}</Title>
        <p id={CONTEXT} className="max-w-[76ch] whitespace-pre-line">
          {question.context}
        </p>
        {answer && (
          <p className="mt-4 flex max-w-[47.5rem] gap-2 rounded-field bg-muted px-4 py-3 font-bold">
            <Pickup thread={thread} />
            <span className="min-w-0 whitespace-pre-line">
              You: {answerLine(question, answer)}
            </span>
          </p>
        )}
        {stuck && (
          <>
            <p className="mt-4 max-w-[76ch]">
              {listening
                ? 'The session is still connected. You can copy your answer if you need it now.'
                : "The session isn't listening. Your answer is saved here until a session picks it up."}
            </p>
            <Button className="mt-3" onClick={() => void pigeon.copyAnswer()}>
              Copy answer
            </Button>
          </>
        )}
        <Opener
          question={question}
          settings={state.settings}
          onOpen={(shot, from) =>
            pigeon.dispatch({
              type: 'show',
              view: { kind: 'full', shot, from },
            })
          }
        />
      </div>
      {pictures.length > 0 && (
        <Pictures
          ref={list}
          question={question}
          shots={pictures}
          plan={plan}
          meant={null}
          taken={answer?.option ?? null}
        />
      )}
      {shown && (
        <OneText
          ref={tiles}
          thread={thread}
          shown={shown}
          height={textPlan?.height}
          meant={null}
          taken={answer?.option ?? null}
        />
      )}
      {texts.length > 0 && !shown && (
        <Texts
          ref={tiles}
          question={question}
          plan={textPlan}
          meant={null}
          taken={answer?.option ?? null}
        />
      )}
      <div ref={below} className="flow-root">
        {question.text && <Draft text={question.text} />}
        {inWords.length > 0 && (
          <ul aria-label="Answers" className="my-4 grid max-w-[47.5rem] gap-1">
            {inWords.map(({ id, button, explanation }) => {
              const yours = taken.includes(id);
              return (
                <li key={id} className="flex gap-2 px-4 py-1">
                  <span className="mt-0.5 w-4.5 shrink-0">
                    {yours && <CheckIcon className="size-4.5 text-answered" />}
                  </span>
                  <span className="min-w-0">
                    <span
                      className={
                        yours ? 'font-semibold' : 'text-muted-foreground'
                      }
                    >
                      {button}
                    </span>
                    {yours && <span className="sr-only">, your answer</span>}
                    {explanation && (
                      <span className="block text-small text-muted-foreground">
                        {explanation}
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        {question.facts.length > 0 && <Facts facts={question.facts} />}
        <Details question={question} />
      </div>
      <Edge side="bottom" className="narrow:hidden" />
    </div>
  );
}
