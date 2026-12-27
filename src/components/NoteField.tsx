import { Button } from "@/components/ui/button";
import { usePigeon } from "../context";
import { CONTEXT, NOTE, TITLE } from "../focus";
import { ariaKeys, caps } from "../keys";
import { CHANGE, inPart } from "../state";
import type { Thread } from "../types.gen";
import { Grow } from "./Grow";
import { Hints } from "./Hints";
import { Key } from "./Key";

type Props = {
  thread: Thread;
  withPictures: boolean;
  /** There is no other place for them. */
  hints: boolean;
  /** The only way to answer this question. */
  big?: boolean;
};

export function NoteField({ thread, withPictures, hints, big = false }: Props) {
  const { pigeon, state } = usePigeon();
  const { settings } = state;
  const note = state.notes[thread.number] ?? "";
  const { options, several, parts } = thread.question;
  const now = inPart(state, thread);
  const together = several || (parts.length > 0 && !now);
  const sendable = note.trim() !== "" && !together;
  const placeholder = big
    ? "Write your answer"
    : options.some((option) => option.id === CHANGE)
      ? "Add a note, or say what should change"
      : now
        ? "Or write your own answer"
        : together
          ? `Add a note${parts.length > 0 ? " to all of them" : ""}`
          : withPictures
            ? "Add a note before you choose, or write your own answer"
            : "Add a note, or write your own answer";

  return (
    <div data-note className={`group flex ${big ? "my-[18px] max-w-[47.5rem] flex-col gap-2 items-start" : "items-end"}`}>
      <Grow
        data-field
        inner={`flex gap-3 px-4.5 ${big ? "min-h-32" : "min-h-11 items-center"}`}
        className={`@container min-w-0 rounded-[1.375rem] bg-muted ${big ? "w-full" : "flex-1"} has-[textarea:focus-visible]:outline-4 has-[textarea:focus-visible]:outline-focus`}
      >
      <textarea
        id={NOTE}
        rows={1}
        data-only={big || undefined}
        // It has the focus as soon as the question opens, so its name has to say what the question is.
        aria-labelledby={big ? `${TITLE} ${NOTE}-name` : undefined}
        aria-describedby={big ? CONTEXT : undefined}
        aria-label={big ? undefined : together ? "Your note" : "Your note or own answer"}
        aria-keyshortcuts={ariaKeys("note", settings)}
        placeholder={placeholder}
        value={note}
        onChange={(event) => {
          // From now on Cmd + Z belongs to the text, see use-keys.ts.
          event.target.dataset.typed = "";
          pigeon.dispatch({ type: "write", number: thread.number, note: event.target.value });
        }}
        className={`my-2.5 field-sizing-content min-w-0 flex-1 ${big ? "max-h-80 self-stretch" : "max-h-40"} resize-none outline-none placeholder:text-muted-foreground placeholder:opacity-100`}
      />
      {big && <span id={`${NOTE}-name`} hidden>Your answer</span>}
      {hints && !sendable && <Hints withPictures={withPictures} className="@max-[46rem]:hidden" />}
      </Grow>
      <Grow side="width" className="shrink-0">
      {(big || sendable) && (
        <Button
          className={`pr-2.5 ${big ? "mt-1" : "glides my-1 ml-2"}`}
          disabled={!sendable}
          aria-keyshortcuts={ariaKeys("send", settings)}
          onClick={() => pigeon.sendWritten()}
        >
          {now ? "Take this" : "Send"}
          <Key caps={caps("send", settings)} where={["note"]} className={big ? "" : "invisible group-focus-within:visible"} />
        </Button>
      )}
      </Grow>
    </div>
  );
}
