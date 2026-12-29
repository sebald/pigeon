import preview from '../../.storybook/preview';
import { Finished } from '../../src/components/Finished';
import { Alone, usePigeon } from '../Playground';

const meta = preview.meta({
  title: 'Patterns/Answering/Answered question',
  component: Finished,
});

function Play({ list }: { list: 'answered' | 'notPickedUp' }) {
  return <Finished thread={usePigeon().state.inbox![list][0]!} />;
}
/** What was chosen is marked, nothing can be answered any more. */
export const Answered = meta.story({
  render: () => (
    <Alone scene="answered">
      <div className="flex h-dvh pt-8">
        <Play list="answered" />
      </div>
    </Alone>
  ),
});
/** The session was closed before it got the answer. */
export const NotPickedUp = meta.story({
  name: 'Unclaimed',
  render: () => (
    <Alone scene="not-picked-up">
      <div className="flex h-dvh pt-8">
        <Play list="notPickedUp" />
      </div>
    </Alone>
  ),
});
