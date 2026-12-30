import { useRef } from 'react';

import preview from '../../.storybook/preview';
import { QuestionMediaBody } from '../../src/components/QuestionMediaBody';
import { shots } from '../../src/pictures';
import { shownText } from '../../src/state';
import { textsOf } from '../../src/texts';
import { usePlan } from '../../src/use-plan';
import { useTextPlan } from '../../src/use-text-plan';
import { Alone, usePigeon, useThread } from '../Playground';

const meta = preview.meta({
  title: 'Patterns/Question/QuestionMediaBody',
  component: QuestionMediaBody,
});

function Play({ of }: { of: number }) {
  const { state } = usePigeon();
  const thread = useThread(of);
  const pictures = thread ? shots(thread.question) : [];
  const texts = thread ? textsOf(thread.question) : [];
  const { plan, page, above, list, below } = usePlan(
    pictures.map(shot => shot.media),
  );
  const tiles = useRef<HTMLElement>(null);
  const shown = thread ? shownText(state, thread) : null;
  const textPlan = useTextPlan(
    { page, above, list: tiles, below },
    shown ? 1 : texts.length,
  );
  if (!thread) return null;
  return (
    <div ref={page} className="p-8">
      <div ref={above} />
      <QuestionMediaBody
        thread={thread}
        pictures={pictures}
        texts={texts}
        shown={shown}
        plan={plan}
        textPlan={textPlan}
        meant={thread.question.recommend?.option ?? null}
        listRef={list}
        tilesRef={tiles}
      />
      <div ref={below} />
    </div>
  );
}

export const Default = meta.story({
  name: 'QuestionMediaBody',
  render: () => (
    <Alone scene="inbox" open={41}>
      <Play of={41} />
    </Alone>
  ),
});
