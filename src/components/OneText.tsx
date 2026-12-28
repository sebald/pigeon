import type { RefObject } from "react";
import { usePigeon } from "../context";
import { textsOf } from "../texts";
import type { Thread } from "../types.gen";
import { AnswerButton } from "./AnswerButton";
import { Edge } from "./Edge";

type Props = {
  thread: Thread;
  /** The option whose text can be read right now. */
  shown: string;
  height: number | undefined;
  /** The option that Cmd + Return would take. */
  meant: string | null;
  /** Already answered, with this one. Then it is marked, and nothing can be chosen. */
  taken?: string | null;
  ref: RefObject<HTMLElement | null>;
};

/** Answers that are texts, one at a time: their names, and beside them one whole text with its button. */
export function OneText({ thread, shown, height, meant, taken, ref }: Props) {
  const { pigeon } = usePigeon();
  const { number, question } = thread;
  const texts = textsOf(question);
  const option = texts.find(({ id }) => id === shown)!;
  const best = taken === undefined ? question.recommend?.option : undefined;
  const read = (id: string) => id !== shown && pigeon.dispatch({ type: "read", number, option: id });

  return (
    <section
      ref={(section) => void (ref.current = section)}
      aria-label="Texts"
      className="@container mt-5 mb-2 max-w-[64rem]"
    >
      {/* By the size of the text, not of the window: with large text they stand below each other sooner. */}
      <div className="grid items-start gap-4 @min-[36rem]:grid-cols-[minmax(11rem,17rem)_minmax(0,1fr)]">
        <ul className="grid min-w-0 gap-1.5">
          {texts.map(({ id, explanation }) => (
            <li key={id} data-option={id} className="min-w-0">
              <button
                type="button"
                data-stop={id}
                aria-current={id === shown ? "true" : undefined}
                // One stop for Tab, the arrows go through them. Otherwise Tab would change the text on the way to its button.
                tabIndex={id === shown ? 0 : -1}
                className={`block w-full rounded-field px-4 py-2.5 text-left ${id === shown ? "bg-secondary" : "hover:bg-muted"}`}
                onFocus={() => read(id)}
                // Safari doesn't focus what is clicked.
                onClick={(event) => event.currentTarget.focus()}
              >
                <span className="flex flex-wrap gap-x-[9px]">
                  <b className="font-bold">{id === "today" ? "Today" : id}</b>
                  {id === best && <span className="font-bold text-recommend">Recommended</span>}
                  {id === taken && <span className="font-bold text-answered">You chose this</span>}
                </span>
                {explanation && <span className="block text-pretty text-muted-foreground">{explanation}</span>}
              </button>
            </li>
          ))}
        </ul>
        <div
          data-option={shown}
          className="grid min-w-0 grid-rows-[minmax(0,1fr)_auto] overflow-hidden rounded-picture bg-muted wide:max-h-(--room)"
          style={{ "--room": `max(16rem, ${height ?? 0}px)` } as React.CSSProperties}
        >
          <div
            // Another text is another element: it starts at its top, also while the one before still scrolls.
            key={shown}
            role="region"
            aria-label={`Text ${shown === "today" ? "of today" : shown}`}
            tabIndex={0}
            data-reading
            className="scrolls relative min-h-0 overflow-y-auto rounded-picture px-6 pt-5 pb-4 -outline-offset-4! [--edge:var(--muted)] narrow:overflow-visible narrow:px-4"
          >
            <Edge side="top" className="narrow:hidden" />
            <p className="max-w-[52ch] wrap-break-word whitespace-pre-line [unicode-bidi:plaintext]">{option.text}</p>
            <Edge side="bottom" className="narrow:hidden" />
          </div>
          {taken === undefined && (
            <div className="relative z-20 flex px-5 pt-2 pb-4 narrow:px-4">
              <AnswerButton option={option} recommended={shown === best} meant={shown === meant} className="max-w-full" />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
