import preview from "../../.storybook/preview";
import { useEffect } from "react";
import { Toaster } from "../../src/components/Toaster";
import type { Tone } from "../../src/state";
import { Alone, usePigeon } from "../Playground";

const meta = preview.meta({ title: "App/Toaster", component: Toaster });

const WORDS: Record<Tone, string> = { good: "Copied", info: "Pip's hat took its question back", problem: "Not sent, the question changed. Please look again" };

function Play({ answers, tone }: { answers: string[]; tone: Tone }) {
  const { pigeon } = usePigeon();
  useEffect(() => {
    if (answers.length === 0) return pigeon.dispatch({ type: "tell", tone, text: WORDS[tone], now: Date.now() });
    for (const answer of answers) pigeon.send(answer);
  }, [pigeon, answers, tone]);
  return <Toaster />;
}
const NONE: string[] = [];
const toasts = (answers: string[], tone: Tone = "good") => meta.story({ render: () => <Alone scene="inbox"><Play answers={answers} tone={tone} /></Alone> });
/** Point at it to close it. How it moves is under Motion. */
export const Sent = toasts(["B"]);
export const SeveralAnswers = toasts(["B", "no", "A"]);
export const Good = toasts(NONE);
export const Info = toasts(NONE, "info");
export const Problem = toasts(NONE, "problem");
