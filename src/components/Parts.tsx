import { useLayoutEffect, useRef, useState } from "react";
import { usePigeon } from "../context";
import { draftOf } from "../state";
import { createSteps } from "../steps";
import { partWords } from "../text";
import type { Thread } from "../types.gen";
import { CheckIcon } from "./Icons";
import { Rows } from "./Rows";

/**
 * A few questions that belong together, one at a time. The steps on top stay
 * where they are and keep the answers. Below them there is always as much room
 * as the longest part needs, so nothing jumps. What moves: steps.ts
 * That a step looks the same in every state, with its detail right after the
 * title, is from shadcn/ui's Trace.
 */
export function Parts({ thread, meant }: { thread: Thread; meant: string | null }) {
  const { pigeon, state } = usePigeon();
  const { parts, open } = draftOf(state, thread);
  const asked = thread.question.parts;
  const box = useRef<HTMLDivElement>(null);
  const [steps] = useState(createSteps);

  useLayoutEffect(() => steps.show(box.current!, open), [steps, open]);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(() => steps.measure());
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, [steps]);

  return (
    <div ref={box} className="@container mt-4 mb-2 max-w-[47.5rem]">
      <div className="relative">
        <span data-marker aria-hidden className="absolute inset-x-0 top-0 rounded-field bg-secondary" />
        <ol aria-label="Steps" className="relative">
          {asked.map((part, i) => {
            const answer = parts[i];
            const now = i === open;
            return (
              <li key={i} data-part={i}>
                <button
                  type="button"
                  data-heavy
                  disabled={!answer && !now}
                  // One is already there.
                  tabIndex={now ? -1 : undefined}
                  aria-current={now ? "step" : undefined}
                  className={`pressable group flex min-h-10 w-full items-center gap-x-3 rounded-field px-3.5 py-2 text-left disabled:cursor-default ${now || answer ? "" : "text-muted-foreground"} ${answer && !now ? "hover:bg-muted" : ""}`}
                  onClick={() => !now && pigeon.dispatch({ type: "openPart", part: i })}
                >
                  <span aria-hidden data-on={answer ? true : undefined} className="tick-box grid w-5 shrink-0 place-items-center *:col-start-1 *:row-start-1">
                    <span className="tick-number text-small">{i + 1}</span>
                    <CheckIcon className="draws size-4.5 text-answered" />
                  </span>
                  <span className="grid min-w-0 flex-1 gap-x-3 @min-[36rem]:grid-cols-[fit-content(60%)_minmax(0,1fr)]">
                    <span data-title>{part.title}</span>
                    {/* Every answer it could get already has its room, so nothing moves when one comes. */}
                    <span className="grid font-semibold *:col-start-1 *:row-start-1">
                      {part.options.map(({ id, button }) => (
                        <span key={id} aria-hidden className="invisible">
                          {button}
                        </span>
                      ))}
                      {answer && (
                        <span key={partWords(part, answer)} title={answer.note ?? undefined} className={`glides ${answer.note ? "line-clamp-2" : ""}`}>
                          {partWords(part, answer)}
                        </span>
                      )}
                    </span>
                  </span>
                  <span className={`text-small text-muted-foreground ${answer && !now ? "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" : "invisible"}`}>Change</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] *:col-start-1 *:row-start-1">
        {asked.map((part, i) => (
          <section key={i} data-panel={i} data-now={i === open || undefined} inert={i !== open} aria-hidden={i !== open || undefined} className="step-panel">
            <h2 data-part-now={i === open || undefined} tabIndex={-1} className="font-heading text-dialog font-semibold">
              {part.title}
            </h2>
            {part.context && <p>{part.context}</p>}
            <Rows label={part.title} options={part.options} recommended={part.recommend.option} meant={i === open ? meant : null} />
            <p>
              <b className="font-bold text-recommend">{part.recommend.short}</b> {part.recommend.reason}
            </p>
          </section>
        ))}
        <section data-panel={asked.length} data-now={open >= asked.length || undefined} inert={open < asked.length} aria-hidden={open < asked.length || undefined} className="step-panel">
          <h2 className="font-heading text-dialog font-semibold">That's all {asked.length}</h2>
          <p>Have a last look at your answers. Nothing is sent yet.</p>
        </section>
      </div>
    </div>
  );
}
