import { cn } from "@/lib/utils";
import type { Where } from "../keys";

type Props = {
  /** One cap per key. Nothing is shown if it is empty. */
  caps: string[];
  /** Where it works. It is hidden while the focus is somewhere else, see app.css. */
  where?: Where[];
  className?: string;
};

/** A key as it is printed on a button. Screen readers get it from aria-keyshortcuts instead. */
export function Key({ caps, where, className }: Props) {
  if (caps.length === 0) return null;
  return (
    <span aria-hidden data-where={where?.join(" ")} className={cn("inline-flex shrink-0 justify-center gap-0.5", className)}>
      {caps.map((cap) => (
        <kbd
          key={cap}
          className="inline-grid h-[1.1875rem] min-w-[1.1875rem] place-items-center rounded-[6px] border border-current/40 px-1 font-sans text-key font-semibold"
        >
          {cap}
        </kbd>
      ))}
    </span>
  );
}
