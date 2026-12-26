import { Button } from "@/components/ui/button";
import { usePigeon } from "../context";
import { NOTE } from "../focus";
import { hint } from "../keys";
import type { Thread } from "../types.gen";
import { Key } from "./Key";

export function NoteField({ thread, withPictures }: { thread: Thread; withPictures: boolean }) {
  const { pigeon, state } = usePigeon();
  const { letterKeys } = state.settings;
  const note = state.notes[thread.number] ?? "";
  const placeholder =
    thread.mail.options.length === 0
      ? "Write your answer"
      : withPictures
        ? "Add a note before you choose, or write your own answer"
        : "Add a note, or write your own answer";

  return (
    <div className="group @container flex min-h-[42px] items-center gap-3 rounded-field bg-muted px-4 has-[textarea:focus-visible]:outline-2 has-[textarea:focus-visible]:outline-foreground">
      <textarea
        id={NOTE}
        rows={1}
        aria-label={thread.mail.options.length === 0 ? "Your answer" : "Your note or own answer"}
        placeholder={placeholder}
        value={note}
        onChange={(event) => pigeon.dispatch({ type: "write", number: thread.number, note: event.target.value })}
        className="my-2.5 field-sizing-content max-h-40 min-w-0 flex-1 resize-none outline-none placeholder:text-muted-foreground placeholder:opacity-100"
      />
      {note.trim() ? (
        <Button className="my-[5px]" onClick={() => pigeon.send(null)}>
          Send
          <span className="hidden group-has-[textarea:focus]:inline">
            <Key>{hint("send", letterKeys)}</Key>
          </span>
        </Button>
      ) : (
        <span aria-hidden className="flex shrink-0 gap-3.5 text-small text-muted-foreground small:hidden @max-[40rem]:hidden">
          <Hint keys={hint("note", letterKeys)} does="note" />
          {withPictures && <Hint keys={hint("full", letterKeys)} does="full size" />}
          <Hint keys={hint("previous", letterKeys) + hint("next", letterKeys)} does="next mail" />
        </span>
      )}
    </div>
  );
}

function Hint({ keys, does }: { keys: string; does: string }) {
  if (!keys) return null;
  return (
    <span>
      <b className="font-bold text-foreground">{keys}</b> {does}
    </span>
  );
}
