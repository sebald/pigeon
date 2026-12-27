import preview from "../../.storybook/preview";
import { useEffect } from "react";
import { Toaster } from "../../src/components/Toaster";
import { Alone, usePigeon } from "../Playground";

const meta = preview.meta({ title: "App/Toaster", component: Toaster });

function Play({ answers }: { answers: string[] }) {
  const { pigeon } = usePigeon();
  useEffect(() => {
    if (answers.length === 0) return pigeon.dispatch({ type: "tell", text: "Copied", now: Date.now() });
    for (const answer of answers) pigeon.send(answer);
  }, [pigeon, answers]);
  return <Toaster />;
}
const toasts = (...answers: string[]) => meta.story({ render: () => <Alone scene="inbox"><Play answers={answers} /></Alone> });
/** Point at it to close it. How it moves is under Motion. */
export const Sent = toasts("B");
export const SeveralAnswers = toasts("B", "no", "A");
export const Message = toasts();
