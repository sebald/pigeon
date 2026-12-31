import { useRef } from 'react';

import preview from '../../.storybook/preview';
import { QuestionMediaBody } from '../../src/components/QuestionMediaBody';
import { shots } from '../../src/pictures';
import { shownText } from '../../src/state';
import { textsOf } from '../../src/texts';
import type { Thread } from '../../src/types.gen';
import { usePlan } from '../../src/use-plan';
import { useTextPlan } from '../../src/use-text-plan';
import { Alone, usePigeon, useThread } from '../Playground';

const meta = preview.meta({
  title: 'Patterns/Answering/QuestionMediaBody',
  component: QuestionMediaBody,
});

function Play({ thread, single }: { thread: Thread | null; single?: boolean }) {
  const { state } = usePigeon();
  const pictures = thread ? shots(thread.question) : [];
  const texts = thread ? textsOf(thread.question) : [];
  const { plan, page, above, list, below } = usePlan(
    pictures.map(shot => shot.media),
  );
  const tiles = useRef<HTMLElement>(null);
  const textsToChoose = single ? 'oneAtATime' : 'sideBySide';
  const shown =
    thread &&
    shownText(
      { ...state, settings: { ...state.settings, textsToChoose } },
      thread,
    );
  const textPlan = useTextPlan(
    { page, above, list: tiles, below },
    shown ? 1 : texts.length,
  );
  if (!thread) return <p className="p-8">Sent.</p>;
  const { answer, question } = thread;
  return (
    <div ref={page} className="h-dvh overflow-y-auto px-8">
      <div ref={above} className="h-10" />
      <QuestionMediaBody
        thread={thread}
        pictures={pictures}
        texts={texts}
        shown={shown}
        plan={plan}
        textPlan={textPlan}
        meant={answer ? null : (question.recommend?.option ?? null)}
        taken={answer?.option}
        listRef={list}
        tilesRef={tiles}
      />
      <div ref={below} />
    </div>
  );
}

const Open = ({ of, single }: { of: number; single?: boolean }) => (
  <Play thread={useThread(of)} single={single} />
);
const AnsweredWith = ({ what }: { what: 'pictures' | 'texts' }) => (
  <Play
    thread={
      usePigeon().state.inbox!.answered.find(({ question }) =>
        what === 'texts'
          ? textsOf(question).length > 0
          : shots(question).length > 0,
      ) ?? null
    }
  />
);

export const PicturesToChoose = meta.story({
  name: 'Pictures',
  render: () => (
    <Alone scene="inbox" open={42}>
      <Open of={42} />
    </Alone>
  ),
});
export const TextsSideBySide = meta.story({
  name: 'Texts side by side',
  render: () => (
    <Alone scene="texts" open={92}>
      <Open of={92} />
    </Alone>
  ),
});
export const OneTextAtATime = meta.story({
  name: 'One text at a time',
  render: () => (
    <Alone scene="texts" open={92}>
      <Open of={92} single />
    </Alone>
  ),
});
/** What was chosen is marked, and nothing can be answered. */
export const AnsweredPictures = meta.story({
  name: 'Answered, pictures',
  render: () => (
    <Alone scene="answered">
      <AnsweredWith what="pictures" />
    </Alone>
  ),
});
export const AnsweredTexts = meta.story({
  name: 'Answered, texts',
  render: () => (
    <Alone scene="texts">
      <AnsweredWith what="texts" />
    </Alone>
  ),
});
