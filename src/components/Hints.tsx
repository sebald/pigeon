import { usePigeon } from "../context";
import { caps, whereOf, type Command } from "../keys";
import { Key } from "./Key";

/** The keys one needs most, for the eye only: screen readers get them from the buttons. */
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

function Hint({ of, does }: { of: Command; does: string }) {
  const { settings } = usePigeon().state;
  const keys = caps(of, settings);
  if (keys.length === 0) return null;
  return (
    <span data-where={whereOf(of).join(" ")} className="flex items-center gap-1.5">
      <Key caps={keys} /> {does}
    </span>
  );
}
