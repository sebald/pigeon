import { useRef, type FocusEvent } from 'react';

import { useClock, usePigeon } from '../context';
import { CONTEXT, optionAt } from '../focus';
import { useFocused } from '../key-room';
import { ariaKeys, caps, whereOf } from '../keys';
import { shots } from '../pictures';
import { choices, draftOf, inPart, shownText, written } from '../state';
import { sendWords } from '../text';
import { textsOf } from '../texts';
import type { Thread } from '../types.gen';
import { usePlan } from '../use-plan';
import { useTextPlan } from '../use-text-plan';
import { AnswerButton } from './AnswerButton';
import { Edge } from './Edge';
import { Details, Draft, Facts } from './Extras';
import { FieldHints, Hints } from './Hints';
import { KeyedButton } from './KeyedButton';
import { NoteField } from './NoteField';
import { OneText } from './OneText';
import { Opener } from './Opener';
import { Parts } from './Parts';
import { Pictures } from './Pictures';
import { QuestionUpdate } from './QuestionUpdate';
import { Rows } from './Rows';
import { Texts } from './Texts';
import { Title } from './Title';

/** After this long an update isn't "just now" any more. */
const JUST_NOW_MS = 5 * 60_000;

export function QuestionView({ thread }: { thread: Thread }) {
  const { pigeon, state } = usePigeon();
  const now = useClock();
  const { settings } = state;
  const noted = written(state, thread);
  const { question } = thread;
  const pictures = shots(question);
  const texts = textsOf(question);
  const withoutPicture = question.options.filter(
    option => !option.media && !option.text,
  );
  const { recommended } = choices(state, thread);
  const { ticked, previous } = draftOf(state, thread);
  const hasParts = question.parts.length > 0;
  const asRows =
    question.several || withoutPicture.some(option => option.explanation);
  const ownWords = question.options.length === 0 && !hasParts;
  // Several answers go out together, with a button of their own.
  const together = question.several || (hasParts && !inPart(state, thread));
  const buttons = together || (!asRows && withoutPicture.length > 0);
  const changedNow = now - (state.changedAt[thread.number] ?? 0) < JUST_NOW_MS;

  // Follows the focus: this is the one Cmd + Return would take, see use-keys.ts.
  const [focused, setFocused] = useFocused();
  const shown = shownText(state, thread);
  const meant = focused ?? shown ?? recommended;
  const following = {
    onFocus: (event: FocusEvent) => setFocused(optionAt(event.target)),
    onBlur: () => setFocused(null),
  };

  const { plan, page, above, list, below } = usePlan(
    pictures.map(shot => shot.media),
  );
  const tiles = useRef<HTMLElement>(null);
  const textPlan = useTextPlan(
    { page, above, list: tiles, below },
    shown ? 1 : texts.length,
  );

  return (
    <>
      <div
        ref={page}
        data-page
        // With very large text the note and buttons need most of the window. Then all of it scrolls.
        className="scrolls min-h-56 flex-1 overflow-y-auto px-10 small:px-5 narrow:overflow-visible"
        {...following}
      >
        <Edge side="top" className="narrow:hidden" />
        <div ref={above} className="flow-root">
          <Title cameBack={thread.rounds.length > 0}>{question.title}</Title>
          <p id={CONTEXT} className="max-w-[76ch] whitespace-pre-line">
            {question.context}
          </p>
          <QuestionUpdate
            change={thread.change}
            recent={changedNow}
            notes={previous}
          />
          <Opener
            question={question}
            settings={settings}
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
            meant={meant}
          />
        )}
        {shown && (
          <OneText
            ref={tiles}
            thread={thread}
            shown={shown}
            height={textPlan?.height}
            meant={meant}
          />
        )}
        {texts.length > 0 && !shown && (
          <Texts
            ref={tiles}
            question={question}
            plan={textPlan}
            meant={meant}
          />
        )}
        <div ref={below} className="flow-root">
          {question.text && <Draft text={question.text} />}
          {asRows && (
            <Rows
              label="Answers"
              options={withoutPicture}
              recommended={recommended}
              meant={meant}
              ticked={question.several ? ticked : undefined}
            />
          )}
          {hasParts && <Parts thread={thread} meant={meant} />}
          {ownWords && <NoteField thread={thread} hints={false} big />}
          {question.facts.length > 0 && <Facts facts={question.facts} />}
          {question.recommend && (
            <p className="max-w-[76ch]">
              <b className="font-bold text-recommend">
                {question.recommend.short}
              </b>{' '}
              {question.recommend.reason}
            </p>
          )}
          <Details question={question} />
        </div>
        <Edge side="bottom" className="narrow:hidden" />
      </div>
      <div
        data-footer
        className={`@container shrink-0 px-10 pb-4 small:px-5 ${ownWords ? 'pt-3' : 'pt-1.5'}`}
        {...following}
      >
        {!ownWords && <NoteField thread={thread} hints={buttons} />}
        {/* Always there and always as high. The toast may lie on top of its right end. */}
        <div
          className={`flex min-h-14 items-center ${ownWords ? 'mt-4' : 'mt-2'}`}
        >
          {together ? (
            <KeyedButton
              data-part-now={hasParts || undefined}
              data-send
              variant="default"
              button={hasParts ? 'glides' : undefined}
              words={sendWords(question, ticked.length)}
              keys={caps('take', settings)}
              where={[...whereOf('take'), 'note']}
              noted={noted}
              works="always"
              aria-keyshortcuts={ariaKeys('take', settings)}
              onClick={() => pigeon.send(null)}
            />
          ) : buttons ? (
            <div
              role="group"
              aria-label="Answers"
              data-answers
              className="flex min-w-0 grow flex-wrap gap-2"
            >
              {withoutPicture.map(option => (
                <div key={option.id} data-option={option.id}>
                  <AnswerButton
                    option={option}
                    recommended={option.id === recommended}
                    meant={option.id === meant}
                    settings={settings}
                    noted={noted}
                    onChoose={id => pigeon.choose(id)}
                  />
                </div>
              ))}
            </div>
          ) : ownWords ? (
            <FieldHints empty={!state.notes[thread.number]} />
          ) : (
            <Hints settings={settings} className="@max-[44rem]:hidden" />
          )}
        </div>
      </div>
    </>
  );
}
