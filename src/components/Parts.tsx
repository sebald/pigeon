import { useLayoutEffect, useRef, useState } from "react";
import { usePigeon } from "../context";
import { createFold } from "../fold";
import { draftOf } from "../state";
import { partWords } from "../text";
import type { Thread } from "../types.gen";
import { CheckIcon } from "./Icons";
import { Rows } from "./Rows";

/**
 * A few questions that belong together. One is open, the answered ones are a line
 * above it, the others wait below. Nothing is sent before all have an answer.
 * How they open and close, and what the data attributes are for: fold.ts
 */
export function Parts({ thread, meant }: { thread: Thread; meant: string | null }) {
  const { pigeon, state } = usePigeon();
  const { parts, open } = draftOf(state, thread);
  const list = useRef<HTMLOListElement>(null);
  const [fold] = useState(createFold);

  useLayoutEffect(() => fold(list.current!), [fold, open, parts]);

  return (
    <ol ref={list} className="mt-[18px] mb-2 grid max-w-[47.5rem] gap-2">
      {thread.question.parts.map((part, i) => {
        const answer = parts[i];
        if (i === open) {
          return (
            <li key={i} data-part={i} data-kind="open" className="relative py-2">
              <h2 data-part-now data-title tabIndex={-1} className="font-heading text-name font-semibold outline-none">
                {part.title}
              </h2>
              {part.context && <p data-fresh>{part.context}</p>}
              <div data-fresh className="flow-root">
                <Rows label={part.title} options={part.options} recommended={part.recommend.option} meant={meant} />
                <p>
                  <b className="font-bold text-recommend">{part.recommend.short}</b> {part.recommend.reason}
                </p>
              </div>
            </li>
          );
        }
        return (
          <li key={i} data-part={i} data-kind={answer ? "line" : "waiting"} className="relative">
            {answer ? (
              <button
                type="button"
                data-heavy
                className="pressable group relative isolate flex w-full items-center gap-3 rounded-field px-3.5 py-2 text-left"
                onClick={() => pigeon.dispatch({ type: "openPart", part: i })}
              >
                <span data-fresh className="absolute inset-0 -z-1 rounded-field bg-muted group-hover:bg-secondary" />
                <CheckIcon className="draws size-4.5 text-answered" />
                <span className="min-w-0 flex-1">
                  <span data-title className="block text-small text-muted-foreground">
                    {part.title}
                  </span>
                  <b data-given className="inline-block font-semibold whitespace-pre-line">
                    {partWords(part, answer)}
                  </b>
                </span>
                <span data-fresh className="text-small text-muted-foreground">
                  Change
                </span>
              </button>
            ) : (
              <p className="flex gap-3 px-3.5 py-2 text-muted-foreground">
                <span aria-hidden data-fresh className="w-4 text-center">
                  {i + 1}
                </span>
                <span data-title>{part.title}</span>
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
