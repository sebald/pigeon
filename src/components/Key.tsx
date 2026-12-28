import { cn } from "@/lib/utils";
import type { Where } from "../keys";
import { SIGNS } from "./Icons";

type Props = {
  /** What is pressed together, all on one cap. Nothing is shown if it is empty. */
  caps: string[];
  /** Where it works. It is hidden while the focus is somewhere else, see app.css. */
  where?: Where[];
  className?: string;
};

/** A key as it is printed on a button. The border is only seen with the forced colours of a system, which take the background away. Screen readers get it from aria-keyshortcuts instead. */
export function Key({ caps, where, className }: Props) {
  if (caps.length === 0) return null;
  return (
    <kbd
      aria-hidden
      data-where={where?.join(" ")}
      className={cn(
        "inline-grid h-[1.171875rem] min-w-[1.171875rem] shrink-0 grid-flow-col place-content-center place-items-center gap-0.5 rounded-key border border-transparent bg-current/12 px-[3px] font-mono text-key font-medium whitespace-nowrap text-key-ink",
        className,
      )}
    >
      {caps.map((cap) => {
        const Sign = SIGNS[cap];
        return (
          <span key={cap} data-cap={cap}>
            {Sign ? <Sign className="size-[0.6875rem]" /> : cap}
          </span>
        );
      })}
    </kbd>
  );
}
