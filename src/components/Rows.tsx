import { usePigeon } from "../context";
import { caps, optionAriaKeys, optionLetter, whereOf } from "../keys";
import type { Option } from "../types.gen";
import { CheckIcon } from "./Icons";
import { Key } from "./Key";

type Props = {
  options: Option[];
  recommended: string | null;
  /** Cmd + Return would take it. */
  meant: string | null;
  /** Any number of them: every row is a checkbox. */
  ticked?: string[];
  label: string;
  /** They lie on a grey card, so they are light. */
  onCard?: boolean;
};

/** Options made of words, one below the other, with room to say what each one means. */
export function Rows({ options, recommended, meant, ticked, label, onCard }: Props) {
  const { pigeon, state } = usePigeon();
  const { settings } = state;
  return (
    <ul aria-label={label} className="my-[18px] grid max-w-[47.5rem] gap-2.5">
      {options.map(({ id, button, explanation }) => {
        const best = !ticked && id === recommended;
        const on = ticked?.includes(id);
        const letter = settings.letterKeys && <Key caps={[optionLetter(id)]} className="mt-px" />;
        return (
          <li key={id} data-option={id} className={best ? "ringed my-1.5 rounded-field outline-3 outline-offset-3 outline-recommend" : ""}>
            <button
              type="button"
              {...(ticked && { role: "checkbox", "aria-checked": on })}
              data-stop={id}
              aria-keyshortcuts={optionAriaKeys(id, !ticked && id === meant, settings)}
              // The glow goes around the ring of the recommended one, so that both are seen.
              data-heavy
              className={`pressable flex w-full items-start gap-3 rounded-field ${onCard ? "bg-background" : "bg-muted"} px-4 py-3 text-left hover:bg-secondary active:bg-secondary-hover data-down:bg-secondary-hover ${best ? "outline-offset-6" : ""}`}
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
      data-on={on || undefined}
      className={`tick-box mt-px grid size-[1.1875rem] shrink-0 place-items-center rounded-[7px] border-[1.5px] text-background ${on ? "border-answered bg-answered" : "border-muted-foreground"}`}
    >
      <CheckIcon className="draws size-3.5" />
    </span>
  );
}
