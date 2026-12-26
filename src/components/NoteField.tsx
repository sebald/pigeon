import { Button } from "@/components/ui/button";
import { usePigeon } from "../context";
import { NOTE } from "../focus";
import { ariaKeys, caps } from "../keys";
import { CHANGE, inPart } from "../state";
import type { Thread } from "../types.gen";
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
    <div
      data-note
      className={`group @container flex gap-3 rounded-[1.375rem] bg-muted px-4.5 ${big ? "my-[18px] min-h-32 max-w-[47.5rem] items-end" : "min-h-11 items-center"} has-[textarea:focus-visible]:outline-4 has-[textarea:focus-visible]:outline-focus`}
    >
      <textarea
        id={NOTE}
        rows={1}
        aria-label={big ? "Your answer" : together ? "Your note" : "Your note or own answer"}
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
      {note.trim() && !together ? (
        <Button className="-mr-3 my-1" aria-keyshortcuts={ariaKeys("send", settings)} onClick={() => pigeon.sendWritten()}>
          {now ? "Take this" : "Send"}
          <Key caps={caps("send", settings)} className="hidden group-focus-within:inline-flex" />
        </Button>
      ) : (
        hints && <Hints withPictures={withPictures} className="@max-[46rem]:hidden" />
      )}
    </div>
  );
}
