import { usePigeon } from "../context";
import { optionAriaKeys, optionCaps, optionWhere } from "../keys";
import type { Option } from "../types.gen";
import { KeyedButton } from "./KeyedButton";
import { useNoted } from "./Noted";

type Props = {
  option: Option;
  recommended: boolean;
  /** Cmd + Return would take it. */
  meant: boolean;
  /** In full size there is no note field, so its key stays the one that works there. */
  full?: boolean;
  className?: string;
};

export function AnswerButton({ option, recommended, meant, full, className }: Props) {
  const { pigeon, state } = usePigeon();
  const { settings } = state;
  const noted = useNoted() && !full;
  // As wide as with the key of Cmd + Return, so the buttons beside it stay when Cmd + Return moves.
  const oneCap = !meant && settings.letterKeys && settings.acceptWith === "commandReturn";
  return (
    <KeyedButton
      words={option.button}
      caps={optionCaps(option.id, meant, settings, noted)}
      where={optionWhere(meant, settings, noted)}
      works={meant ? "noted" : undefined}
      wider={meant && noted && settings.acceptWith === "return"}
      variant={recommended ? "default" : "secondary"}
      className={className}
      button={meant || settings.letterKeys ? "pr-2.5 small:pr-2" : undefined}
      inner={oneCap ? "mx-[0.4765rem] translate-x-[calc(var(--typing)*-0.4765rem)]" : undefined}
      // Its picture or text is what the arrows stop at.
      data-stop={option.media || option.text ? undefined : option.id}
      aria-keyshortcuts={optionAriaKeys(option.id, meant, settings, noted)}
      onClick={() => pigeon.choose(option.id)}
    />
  );
}
