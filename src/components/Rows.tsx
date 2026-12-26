import { usePigeon } from "../context";
import { caps, optionAriaKeys, optionLetter, whereOf } from "../keys";
import type { Option } from "../types.gen";
import { Key } from "./Key";

type Props = {
  options: Option[];
  recommended: string | null;
  /** Cmd + Return would take it. */
  meant: string | null;
  /** Any number of them: every row is a checkbox. */
  ticked?: string[];
  label: string;
};

/** Options made of words, one below the other, with room to say what each one means. */
export function Rows({ options, recommended, meant, ticked, label }: Props) {
  const { pigeon, state } = usePigeon();
  const { settings } = state;
  return (
    <ul aria-label={label} className="my-[18px] grid max-w-[47.5rem] gap-2.5">
      {options.map(({ id, button, explanation }) => {
        const best = !ticked && id === recommended;
        const on = ticked?.includes(id);
        const letter = settings.letterKeys && <Key caps={[optionLetter(id)]} className="mt-px" />;
        return (
          <li key={id} data-option={id} className={best ? "my-1.5 rounded-field outline-3 outline-offset-3 outline-recommend" : ""}>
            <button
              type="button"
              {...(ticked && { role: "checkbox", "aria-checked": on })}
              data-stop={id}
              aria-keyshortcuts={optionAriaKeys(id, !ticked && id === meant, settings)}
              // The glow goes around the ring of the recommended one, so that both are seen.
              data-heavy
              className={`pressable flex w-full cursor-default items-start gap-3 rounded-field bg-muted px-4 py-3 text-left hover:bg-secondary ${best ? "outline-offset-6" : ""}`}
              onClick={() => pigeon.choose(id)}
            >
              {ticked ? <Box on={on ?? false} /> : letter}
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-3">
                  <b data-words className="flex-1 font-semibold">
                    {button}
                  </b>
                  {best && <span className="font-bold text-recommend">Recommended</span>}
                  {!ticked && id === meant && <Key caps={caps("take", settings)} where={whereOf("take")} />}
                </span>
                {explanation && <span className="block text-pretty text-muted-foreground">{explanation}</span>}
              </span>
              {ticked && letter}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Box({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={`mt-px grid size-[1.1875rem] shrink-0 place-items-center rounded-[7px] border-[1.5px] ${on ? "border-answered bg-answered text-background" : "border-muted-foreground text-transparent"}`}
    >
      <span className="stamped" data-on={on || undefined}>
        <Check className="size-[13px]" />
      </span>
    </span>
  );
}

export function Check({ className = "size-4" }: { className?: string }) {
  return (
    <svg
      aria-hidden
      className={`shrink-0 ${className}`}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 8.5l3.2 3.2L13 4.8" />
    </svg>
  );
}
