import preview from "../../.storybook/preview";
import { QuestionView } from "../../src/components/QuestionView";
import { Alone, useThread } from "../Playground";
import type { Scene } from "../../src/demo";

const meta = preview.meta({ title: "Question/Question", component: QuestionView });

function Play({ of }: { of: number }) {
  const thread = useThread(of);
  return <main className="flex h-dvh flex-col pt-4">{thread ? <QuestionView key={of} thread={thread} /> : <p className="p-8">Sent.</p>}</main>;
}
const kind = (scene: Scene, of: number) => meta.story({ render: () => <Alone scene={scene} open={of}><Play of={of} /></Alone> });

export const PicturesToChooseFrom = kind("inbox", 42);
export const AboutOnePicture = kind("wide", 39);
export const MayIMergeThis = kind("pull-request", 41);
export const WordsWithExplanation = kind("kinds", 71);
export const SeveralAtOnce = kind("kinds", 72);
export const IsThisTextOkay = kind("kinds", 73);
export const SomethingOnlyYouCanDo = kind("kinds", 74);
export const PartsThatBelongTogether = kind("kinds", 75);
export const YourOwnWords = kind("kinds", 43);
