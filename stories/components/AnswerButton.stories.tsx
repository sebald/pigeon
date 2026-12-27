import preview from "../../.storybook/preview";
import { AnswerButton } from "../../src/components/AnswerButton";
import { Alone, useThread } from "../Playground";

const meta = preview.meta({ title: "The question/Answer buttons", component: AnswerButton });

function Play() {
  const thread = useThread(41);
  return (
    <div className="flex min-h-dvh flex-wrap items-center justify-center gap-2 p-8">
      {thread ? thread.question.options.map((option, i) => <AnswerButton key={option.id} option={option} recommended={i === 0} meant={i === 0} />) : "Sent."}
    </div>
  );
}
/** The recommended one is violet and shows the key that takes it, the others their letter. */
export const All = meta.story({ name: "Answer buttons", render: () => <Alone scene="pull-request" open={41}><Play /></Alone> });
