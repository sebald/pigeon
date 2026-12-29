import preview from '../../.storybook/preview';
import { NoteField } from '../../src/components/NoteField';
import { Alone, useThread } from '../Playground';

const meta = preview.meta({
  title: 'Components/Input/Note field',
  component: NoteField,
});

function Play({ of, big }: { of: number; big?: boolean }) {
  const thread = useThread(of);
  return (
    <div className="p-8">
      {thread ? (
        <NoteField
          thread={thread}
          withPictures={false}
          hints={!big}
          big={big}
        />
      ) : (
        'Sent.'
      )}
    </div>
  );
}
/** Goes along with an answer, or is the answer. "Send" appears with the first letter. */
export const Note = meta.story({
  name: 'Beside the answers',
  render: () => (
    <Alone scene="inbox" open={41}>
      <Play of={41} />
    </Alone>
  ),
});
/** If writing is the only way to answer. */
export const OwnWords = meta.story({
  name: 'Own words only',
  render: () => (
    <Alone scene="inbox" open={43}>
      <h1 id="title" className="px-8 pt-8 font-bold">
        Is the new menu clear on a phone?
      </h1>
      <p id="context" className="px-8">
        Please try it.
      </p>
      <Play of={43} big />
    </Alone>
  ),
});
