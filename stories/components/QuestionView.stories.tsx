import preview from '../../.storybook/preview';
import { QuestionView } from '../../src/components/QuestionView';
import type { Scene } from '../../src/demo';
import { Alone, useThread } from '../Playground';

const meta = preview.meta({
  title: 'Patterns/Answering/Every kind',
  component: QuestionView,
});

function Play({ of }: { of: number }) {
  const thread = useThread(of);
  return (
    <main className="flex h-dvh flex-col pt-4">
      {thread ? (
        <QuestionView key={of} thread={thread} />
      ) : (
        <p className="p-8">Sent.</p>
      )}
    </main>
  );
}
const Kind = ({ scene, of }: { scene: Scene; of: number }) => (
  <Alone scene={scene} open={of}>
    <Play of={of} />
  </Alone>
);

// In the order of "Kinds of questions" in SPEC.md.
export const PicturesToChooseFrom = meta.story({
  name: 'Pictures to choose from',
  render: () => <Kind scene="inbox" of={42} />,
});
export const WordsToChooseFrom = meta.story({
  name: 'Words to choose from',
  render: () => <Kind scene="kinds" of={71} />,
});
export const SeveralAtOnce = meta.story({
  name: 'Several at once',
  render: () => <Kind scene="kinds" of={72} />,
});
export const AboutOnePicture = meta.story({
  name: 'Yes or no, about one picture',
  render: () => <Kind scene="wide" of={39} />,
});
export const MayIDoThis = meta.story({
  name: 'May I do this?',
  render: () => <Kind scene="pull-request" of={41} />,
});
export const IsThisTextOkay = meta.story({
  name: 'Is this text okay?',
  render: () => <Kind scene="kinds" of={73} />,
});
export const YourOwnWords = meta.story({
  name: 'Your own words',
  render: () => <Kind scene="kinds" of={43} />,
});
export const SomethingOnlyYouCanDo = meta.story({
  name: 'Something only you can do',
  render: () => <Kind scene="kinds" of={74} />,
});
export const AFewThatBelongTogether = meta.story({
  name: 'A few that belong together',
  render: () => <Kind scene="kinds" of={75} />,
});
