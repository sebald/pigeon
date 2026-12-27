import { usePigeon } from "../context";
import { caps, printedWhere, type Command } from "../keys";
import { Key } from "./Key";

/** The keys one needs most right now, for the eye only: screen readers get them from the buttons. */
export function Hints({ withPictures, className = "" }: { withPictures: boolean; className?: string }) {
  return (
    <span aria-hidden className={`flex shrink-0 gap-4 text-small text-muted-foreground ${className}`}>
      <Hint of="note" does="note" />
      {withPictures && <Hint of="full" does="full size" />}
      <Hint of="next" does="next question" />
      <Hint of="keys" does="all keys" />
    </span>
  );
}

/** For the only field of a question, which has the focus from the start. In an empty one Cmd + arrows still go through the questions. */
export function FieldHints({ empty }: { empty: boolean }) {
  return (
    <span aria-hidden className="flex gap-4 text-small text-muted-foreground">
      {empty && (
        <span className="glides flex items-center gap-1.5">
          <Key caps={["⌘", "↓"]} className="text-inherit" /> next question
        </span>
      )}
      <span className="flex items-center gap-1.5">
        <Key caps={["⌘", "/"]} className="text-inherit" /> all keys
      </span>
    </span>
  );
}

function Hint({ of, does }: { of: Command; does: string }) {
  const { settings } = usePigeon().state;
  const keys = caps(of, settings);
  if (keys.length === 0) return null;
  return (
    <span data-where={printedWhere(of, settings).join(" ")} className="flex items-center gap-1.5">
      <Key caps={keys} className="text-inherit" /> {does}
    </span>
  );
}
