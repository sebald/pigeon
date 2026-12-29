import preview from "../../.storybook/preview";
import { KeyedButton } from "../../src/components/KeyedButton";
import { NoteField } from "../../src/components/NoteField";
import { NoteSign } from "../../src/components/Noted";
import { Alone, useThread } from "../Playground";

const meta = preview.meta({ title: "Components/Actions/The note goes along", component: KeyedButton });

function Play({ narrow }: { narrow?: boolean }) {
  const thread = useThread(72);
  if (!thread) return "Sent.";
  return (
    <div className="p-8">
      <NoteField thread={thread} hints={false} />
      <div data-answers className={`mt-4 flex flex-wrap gap-2 ${narrow ? "w-[16.5rem]" : ""}`}>
        <KeyedButton variant="default" button="pr-2.5" words="Send 2 of 4" caps={["⌘", "↵"]} where={["question", "list", "full", "note"]} works="always" />
        <KeyedButton button="pr-2.5" words="Not yet" caps={["X"]} where={["question", "list", "full"]} />
      </div>
    </div>
  );
}
/** Write something: every button that sends says "+ note". Nothing goes to another line for it. */
export const Words = meta.story({ name: "In words", render: () => <Alone scene="kinds" open={72}><Play /></Alone> });
/** Without room for the words there is a sign on the corner. */
export const Sign = meta.story({ name: "As a sign", render: () => <Alone scene="kinds" open={72}><Play narrow /></Alone> });
/** The sign alone. */
export const OnlySign = meta.story({ name: "The sign", render: () => <div className="p-8"><div data-noted data-fits="never" className="keyed relative size-9 rounded-button bg-secondary"><NoteSign /></div></div> });
