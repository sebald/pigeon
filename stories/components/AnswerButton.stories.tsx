import preview from '../../.storybook/preview';
import { AnswerButton } from '../../src/components/AnswerButton';
import { NoteField } from '../../src/components/NoteField';
import { written } from '../../src/state';
import { Alone, usePigeon, useThread } from '../Playground';

const meta = preview.meta({
  title: 'Components/Actions/Answer buttons',
  component: AnswerButton,
});

function Play() {
  const { pigeon, state } = usePigeon();
  const thread = useThread(41);
  return (
    <div className="flex min-h-dvh flex-wrap items-center justify-center gap-2 p-8">
      {thread
        ? thread.question.options.map((option, i) => (
            <AnswerButton
              key={option.id}
              option={option}
              recommended={i === 0}
              meant={i === 0}
              settings={state.settings}
              noted={written(state, thread)}
              onChoose={id => pigeon.choose(id)}
            />
          ))
        : 'Sent.'}
    </div>
  );
}
/** The recommended one is violet and shows the key that takes it, the others their letter. */
export const All = meta.story({
  name: 'Answer buttons',
  render: () => (
    <Alone scene="pull-request" open={41}>
      <Play />
    </Alone>
  ),
});

function PlayTyping() {
  const { pigeon, state } = usePigeon();
  const thread = useThread(41);
  if (!thread) return 'Sent.';
  const noted = written(state, thread);
  return (
    <div className="p-8">
      <NoteField thread={thread} hints={false} />
      <div data-answers className="mt-4 flex flex-wrap gap-2">
        {thread.question.options.map((option, i) => (
          <AnswerButton
            key={option.id}
            option={option}
            recommended={i === 0}
            meant={i === 0}
            settings={state.settings}
            noted={noted}
            onChoose={id => pigeon.choose(id)}
          />
        ))}
      </div>
    </div>
  );
}
/** Click into the note field and out again: the answers give the room of their key away and get it back. In a narrow window none of them changes its line. */
export const Typing = meta.story({
  name: 'While one types',
  render: () => (
    <Alone scene="pull-request" open={41}>
      <PlayTyping />
    </Alone>
  ),
});
