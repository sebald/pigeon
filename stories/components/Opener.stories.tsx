import preview from '../../.storybook/preview';
import { Opener } from '../../src/components/Opener';
import { SETTINGS } from '../../src/state';
import { Alone, useThread } from '../Playground';

const meta = preview.meta({
  title: 'Components/Actions/Open the pictures',
  component: Opener,
});

function One({ of }: { of: number }) {
  const question = useThread(of)?.question;
  return (
    <div className="p-8">
      {question && (
        <Opener question={question} settings={SETTINGS} onOpen={() => {}} />
      )}
    </div>
  );
}

/** A click shows full size only in "The whole app". */
export const OnePicture = meta.story({
  name: 'One picture',
  render: () => (
    <Alone scene="wide" open={39}>
      <One of={39} />
    </Alone>
  ),
});
export const Several = meta.story({
  name: 'Several pictures',
  render: () => (
    <Alone scene="wide" open={40}>
      <One of={40} />
    </Alone>
  ),
});
export const AVideo = meta.story({
  name: 'A video',
  render: () => (
    <Alone scene="video" open={45}>
      <One of={45} />
    </Alone>
  ),
});
export const Mixed = meta.story({
  name: 'Pictures and a video',
  render: () => (
    <Alone scene="mixed" open={46}>
      <One of={46} />
    </Alone>
  ),
});
