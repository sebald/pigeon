import { useLayoutEffect, useRef } from "react";
import { usePigeon } from "../context";
import { draftOf } from "../state";
import { partWords } from "../text";
import type { Thread } from "../types.gen";
import { fold } from "../fold";
import { Check, Rows } from "./Rows";

/**
 * A few questions that belong together. One is open, the answered ones are a line
 * above it, the others wait below. Nothing is sent before all have an answer.
 */
export function Parts({ thread, meant }: { thread: Thread; meant: string | null }) {
  const { pigeon, state } = usePigeon();
  const { parts, open } = draftOf(state, thread);
  const list = useRef<HTMLOListElement>(null);
  const places = useRef<ReturnType<typeof fold.places>>(undefined);

  useLayoutEffect(() => {
    if (!list.current) return;
    if (places.current) fold.move(list.current, places.current);
    places.current = fold.places(list.current);
  }, [open, parts]);

  return (
    <ol ref={list} className="mt-[18px] mb-2 grid max-w-[47.5rem] gap-2">
      {thread.question.parts.map((part, i) => {
        const answer = parts[i];
        if (i === open) {
          return (
            <li key={i} data-part={i} className="py-2">
              <h2
                data-part-now
                tabIndex={-1}
                className="here relative font-heading text-name font-semibold"
              >
                {part.title}
              </h2>
              {part.context && <p>{part.context}</p>}
              <div data-fresh>
                <Rows
                  label={part.title}
                  options={part.options}
                  recommended={part.recommend.option}
                  meant={meant}
                />
                <p>
                  <b className="font-bold text-recommend">{part.recommend.short}</b> {part.recommend.reason}
                </p>
              </div>
            </li>
          );
        }
        return (
          <li key={i} data-part={i}>
            {answer ? (
              <button
                type="button"
                className="flex w-full cursor-default items-center gap-3 rounded-field bg-muted px-3.5 py-2 text-left hover:bg-secondary"
                onClick={() => pigeon.dispatch({ type: "openPart", part: i })}
              >
                <Check className="size-4 text-answered" />
                <span className="min-w-0 flex-1">
                  <span className="block text-small text-muted-foreground">{part.title}</span>
                  <b data-given className="inline-block font-semibold whitespace-pre-line">
                    {partWords(part, answer)}
                  </b>
                </span>
                <span className="text-small text-muted-foreground">Change</span>
              </button>
            ) : (
              <p className="flex gap-3 px-3.5 py-2 text-muted-foreground">
                <span aria-hidden className="w-4 text-center">
                  {i + 1}
                </span>
                {part.title}
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
