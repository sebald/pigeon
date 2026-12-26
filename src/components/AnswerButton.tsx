import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { usePigeon } from "../context";
import { optionAriaKeys, optionCaps, optionWhere } from "../keys";
import type { Option } from "../types.gen";
import { Key } from "./Key";

type Props = {
  option: Option;
  recommended: boolean;
  /** Cmd + Return would take it. */
  meant: boolean;
  className?: string;
};

export function AnswerButton({ option, recommended, meant, className }: Props) {
  const { pigeon, state } = usePigeon();
  const { letterKeys } = state.settings;
  return (
    <Button
      variant={recommended ? "default" : "secondary"}
      className={cn("gap-1.5 pr-2.5 small:pr-2", className)}
      data-stop={option.media?.kind === "image" ? undefined : option.id}
      aria-keyshortcuts={optionAriaKeys(option.id, meant, letterKeys)}
      onClick={() => pigeon.choose(option.id)}
    >
      {option.button}
      <Key
        caps={optionCaps(option.id, meant, letterKeys)}
        where={optionWhere(meant)}
        // Always room for two caps, so nothing shifts when Cmd + Return moves to another button.
        className={letterKeys ? "min-w-[2.5rem]" : ""}
      />
    </Button>
  );
}
