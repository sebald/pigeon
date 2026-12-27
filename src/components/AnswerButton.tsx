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
  const { settings } = state;
  // As wide as with the key of Cmd + Return, so the buttons beside it stay when Cmd + Return moves.
  const oneCap = !meant && settings.letterKeys && settings.acceptWith === "commandReturn";
  return (
    <Button
      variant={recommended ? "default" : "secondary"}
      className={cn((meant || settings.letterKeys) && "pr-2.5 small:pr-2", className)}
      data-stop={option.media?.kind === "image" ? undefined : option.id}
      aria-keyshortcuts={optionAriaKeys(option.id, meant, settings)}
      onClick={() => pigeon.choose(option.id)}
    >
      <span className={cn("inline-flex items-center gap-1.5", oneCap && "mx-[0.4765rem]")}>
        {option.button}
        <Key caps={optionCaps(option.id, meant, settings)} where={optionWhere(meant, settings)} />
      </span>
    </Button>
  );
}
