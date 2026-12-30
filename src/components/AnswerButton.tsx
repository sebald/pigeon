import { optionAriaKeys, optionCaps, optionWhere } from '../keys';
import type { Option, Settings } from '../types.gen';
import { KeyedButton } from './KeyedButton';

type Props = {
  option: Option;
  recommended: boolean;
  /** Cmd + Return would take it. */
  meant: boolean;
  settings: Settings;
  /** Something is written in the note field and goes along with this answer. */
  noted: boolean;
  onChoose: (id: string) => void;
  /** In full size there is no note field, so its key stays the one that works there. The picture needs the room, so the button is narrower. */
  full?: boolean;
  className?: string;
};

export function AnswerButton({
  option,
  recommended,
  meant,
  settings,
  noted: hasNote,
  onChoose,
  full,
  className,
}: Props) {
  const noted = hasNote && !full;
  return (
    <KeyedButton
      words={option.button}
      keys={optionCaps(option.id, meant, settings, noted)}
      where={optionWhere(meant, settings, noted)}
      noted={hasNote}
      works={meant ? 'noted' : undefined}
      wider={meant && noted && settings.acceptWith === 'return'}
      variant={recommended ? 'default' : 'secondary'}
      size={full ? 'tight' : undefined}
      className={className}
      // Its picture or text is what the arrows stop at.
      data-stop={option.media || option.text ? undefined : option.id}
      aria-keyshortcuts={optionAriaKeys(option.id, meant, settings, noted)}
      onClick={() => onChoose(option.id)}
    />
  );
}
