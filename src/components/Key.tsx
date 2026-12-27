import { cn } from "@/lib/utils";
import type { Where } from "../keys";
import { SIGNS } from "./Icons";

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
        "inline-grid h-5 min-w-5 shrink-0 grid-flow-col place-content-center place-items-center gap-0.5 rounded-key border border-current/45 px-[3px] font-mono text-key font-medium text-key-ink",
        className,
      )}
    >
      {caps.map((cap) => {
        const Sign = SIGNS[cap];
        return (
          <span
            key={cap}
            data-cap={cap}
            data-down={held?.includes(cap) || undefined}
            className={`key-cap ${lit.includes(cap) ? "rounded-[3px] bg-primary-foreground px-0.5 py-px text-primary" : ""}`}
          >
            {Sign ? <Sign className="size-3" /> : cap}
          </span>
        );
      })}
    </kbd>
  );
}
