import { Button } from "@/components/ui/button";
import { usePigeon } from "../context";
import { answerLine } from "../text";
import type { Thread } from "../types.gen";
import { Edge } from "./Edge";
import { Title } from "./Title";

export function NotPickedUp({ thread }: { thread: Thread }) {
  const { pigeon } = usePigeon();
  const { question, answer, listening } = thread;
  return (
    <div className="scrolls min-h-0 flex-1 overflow-y-auto px-10 pb-8 small:px-5 narrow:overflow-visible">
      <Edge side="top" className="narrow:hidden" />
      <Title>{question.title}</Title>
      <p className="max-w-[76ch]">
        {listening
          ? "The session is still there but hasn't picked up your answer yet."
          : "The session that asked is closed, so your answer is waiting here. It gets the answer when it runs again."}
      </p>
      {answer && <p className="mt-3.5 max-w-[76ch] font-bold whitespace-pre-line">You: {answerLine(question, answer)}</p>}
      <Button className="mt-2.5" onClick={() => void pigeon.copyAnswer()}>
        Copy answer
      </Button>
      <Edge side="bottom" className="narrow:hidden" />
    </div>
  );
}
