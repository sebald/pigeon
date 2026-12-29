import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import { usePigeon } from '../context';
import { useKeyRoom } from '../key-room';
import { optionAriaKeys, optionCaps, optionWhere } from '../keys';
import type { Option } from '../types.gen';
import { Key } from './Key';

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
  const caps = optionCaps(option.id, meant, settings);
  const place = useKeyRoom(caps);
  // As wide as with the key of Cmd + Return, so the buttons beside it stay when Cmd + Return moves.
  const oneCap =
    !meant && settings.letterKeys && settings.acceptWith === 'commandReturn';
  return (
    <div ref={place} className={cn('keyed', className)}>
      <Button
        variant={recommended ? 'default' : 'secondary'}
        className={cn(
          'min-w-0 shrink grow overflow-clip',
          (meant || settings.letterKeys) && 'pr-2.5 small:pr-2',
        )}
        // Its picture or text is what the arrows stop at.
        data-stop={option.media || option.text ? undefined : option.id}
        aria-keyshortcuts={optionAriaKeys(option.id, meant, settings)}
        onClick={() => pigeon.choose(option.id)}
      >
        <span
          className={cn(
            'inline-flex items-center gap-1.5',
            oneCap &&
              'mx-[0.4765rem] translate-x-[calc(var(--typing)*-0.4765rem)]',
          )}
        >
          {option.button}
          <Key caps={caps} where={optionWhere(meant, settings)} />
        </span>
      </Button>
    </div>
  );
}
