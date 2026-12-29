import preview from '../../.storybook/preview';
import { Details, Draft, Facts } from '../../src/components/Extras';
import { Alone, useThread } from '../Playground';

const meta = preview.meta({ title: 'Components/Content/Extras' });

function Play() {
  const thread = useThread(42);
  return (
    thread && (
      <Details
        question={{
          ...thread.question,
          details: "Everything that doesn't have to be read.",
        }}
      />
    )
  );
}
/** What a question can bring along: a text to check, facts and details. */
export const All = meta.story({
  name: 'Extras',
  render: () => (
    <Alone scene="inbox">
      <div className="p-8">
        <Draft text={'Good catch!\n\nI added a test for it.'} />
        <Facts
          facts={[
            ['Checks', 'All passed'],
            ['Visible change', 'None'],
          ]}
        />
        <Play />
      </div>
    </Alone>
  ),
});
