import preview from '../../.storybook/preview';
import { Pictures } from '../../src/components/Pictures';
import { shots } from '../../src/pictures';
import { usePlan } from '../../src/use-plan';
import { Alone, useThread } from '../Playground';

const meta = preview.meta({
  title: 'Patterns/Answering/Pictures',
  component: Pictures,
});

function Play({ of }: { of: number }) {
  const question = useThread(of)?.question;
  const pictures = question ? shots(question) : [];
  const { plan, page, above, list, below } = usePlan(
    pictures.map(shot => shot.media),
  );
  if (!question) return <p className="p-8">Sent.</p>;
  return (
    <div ref={page} className="h-dvh overflow-y-auto px-8">
      <div ref={above} className="h-10" />
      <Pictures
        ref={list}
        question={question}
        shots={pictures}
        plan={plan}
        meant={question.recommend?.option ?? null}
      />
      <div ref={below} />
    </div>
  );
}
/** As large as the window allows. */
export const ThreeInARow = meta.story({
  name: 'Three in a row',
  render: () => (
    <Alone scene="inbox" open={42}>
      <Play of={42} />
    </Alone>
  ),
});
export const TwoByTwo = meta.story({
  name: 'Two by two',
  render: () => (
    <Alone scene="wide" open={40}>
      <Play of={40} />
    </Alone>
  ),
});
/** In "The whole app", Space, Return or a click opens them, and the arrows go through all three. */
export const Mixed = meta.story({
  name: 'Pictures and a video',
  render: () => (
    <Alone scene="mixed" open={46}>
      <Play of={46} />
    </Alone>
  ),
});
