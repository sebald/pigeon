import { cn } from "@/lib/utils";
import type { Where } from "../keys";

type Props = {
  /** What is pressed together, all on one cap. Nothing is shown if it is empty. */
  caps: string[];
  /** Where it works. It is hidden while the focus is somewhere else, see app.css. */
  where?: Where[];
  /** These were not pressed, and should have been. */
  lit?: string[];
  /** These are held down right now. */
  held?: string[];
  className?: string;
};

/** A key as it is printed on a button. Screen readers get it from aria-keyshortcuts instead. */
export function Key({ caps, where, lit = [], held, className }: Props) {
  if (caps.length === 0) return null;
  return (
    <kbd
      aria-hidden
      data-where={where?.join(" ")}
      className={cn(
        "inline-grid h-[1.1875rem] min-w-[1.1875rem] shrink-0 grid-flow-col place-content-center place-items-center gap-[3px] rounded-key border border-current/40 px-1 font-sans text-key font-semibold",
        className,
      )}
    >
      {caps.map((cap) => (
        <span key={cap} data-down={held?.includes(cap) || undefined} className={`key-cap ${lit.includes(cap) ? "rounded-[4px] bg-primary-foreground px-1 py-px text-primary" : ""}`}>
          {cap}
        </span>
      ))}
    </kbd>
  );
}
