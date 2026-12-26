import { Button } from "@/components/ui/button";
import { usePigeon } from "../context";
import { optionAriaKeys, optionHint } from "../keys";
import type { Option } from "../types.gen";
import { Key } from "./Key";

export function AnswerButton({ option, recommended, className }: { option: Option; recommended: boolean; className?: string }) {
  const { pigeon, state } = usePigeon();
  const { letterKeys } = state.settings;
  return (
    <Button
      variant={recommended ? "default" : "secondary"}
      className={className}
      aria-keyshortcuts={optionAriaKeys(option.id, recommended, letterKeys)}
      onClick={() => pigeon.choose(option.id)}
    >
      {option.button}
      <Key>{optionHint(option.id, recommended, letterKeys)}</Key>
    </Button>
  );
}
