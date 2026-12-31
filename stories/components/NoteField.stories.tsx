import preview from '../../.storybook/preview';
import {
  InlineNoteField,
  StandaloneAnswerField,
} from '../../src/components/NoteField';
import { Alone, useThread } from '../Playground';

const meta = preview.meta({
  title: 'Components/Input/Note field',
  component: InlineNoteField,
});

function PlayInline({ of }: { of: number }) {
  const thread = useThread(of);
  return (
    <div className="p-8">
      {thread ? <InlineNoteField thread={thread} hints /> : 'Sent.'}
    </div>
  );
}

function PlayStandalone({ of }: { of: number }) {
  const thread = useThread(of);
  return (
    <div className="p-8">
      {thread ? <StandaloneAnswerField thread={thread} /> : 'Sent.'}
    </div>
  );
}
/** Goes along with an answer, or is the answer. "Send" appears with the first letter. */
export const Note = meta.story({
  name: 'Beside the answers',
  render: () => (
    <Alone scene="inbox" open={41}>
      <PlayInline of={41} />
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
      <PlayStandalone of={43} />
    </Alone>
  ),
});
