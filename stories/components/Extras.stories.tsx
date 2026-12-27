import preview from "../../.storybook/preview";
import { Behind, Draft, Facts } from "../../src/components/Extras";
import { Alone, useThread } from "../Playground";

const meta = preview.meta({ title: "Question/Extras" });

function Play() {
  const thread = useThread(42);
  return thread && <Behind thread={{ ...thread, question: { ...thread.question, details: "Everything that doesn't have to be read." } }} />;
}
/** What a question can bring along: a text to check, facts, details and earlier messages. */
export const All = meta.story({
  render: () => (
    <Alone scene="inbox">
      <div className="p-8">
        <Draft text={"Good catch!\n\nI added a test for it."} />
        <Facts facts={[["Checks", "All passed"], ["Visible change", "None"]]} />
        <Play />
      </div>
    </Alone>
  ),
});
