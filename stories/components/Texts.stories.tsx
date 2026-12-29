import { useRef } from 'react';

import preview from '../../.storybook/preview';
import { Texts } from '../../src/components/Texts';
import { textsOf } from '../../src/texts';
import { useTextPlan } from '../../src/use-text-plan';
import { Alone, useThread } from '../Playground';

const meta = preview.meta({
  title: 'Patterns/Answering/Texts',
  component: Texts,
});

function Play({ of }: { of: number }) {
  const question = useThread(of)?.question;
  const page = useRef<HTMLDivElement>(null);
  const above = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const below = useRef<HTMLDivElement>(null);
  const plan = useTextPlan(
    { page, above, list, below },
    question ? textsOf(question).length : 0,
  );
  if (!question) return <p className="p-8">Sent.</p>;
  return (
    <div ref={page} className="h-dvh overflow-y-auto px-8">
      <div ref={above} className="h-10" />
      <Texts
        ref={list}
        question={question}
        plan={plan}
        meant={question.recommend?.option ?? null}
      />
      <div ref={below} />
    </div>
  );
}
/** They go on, and say so. */
export const Long = meta.story({
  name: 'Three long ones',
  render: () => (
    <Alone scene="texts" open={91}>
      <Play of={91} />
    </Alone>
  ),
});
/** Nothing to open, everything is there. */
export const Short = meta.story({
  name: 'Two short ones',
  render: () => (
    <Alone scene="texts" open={92}>
      <Play of={92} />
    </Alone>
  ),
});
/** One of them is written from right to left. */
export const Five = meta.story({
  name: 'Five of different length',
  render: () => (
    <Alone scene="texts" open={93}>
      <Play of={93} />
    </Alone>
  ),
});
