import { usePigeon } from '../context';
import { ariaKeys, caps } from '../keys';
import { firstShot, shots as shotsOf } from '../pictures';
import type { Question } from '../types.gen';
import { ExpandIcon } from './Icons';
import { Key } from './Key';
import { Button } from './ui/button';

/** Opens the pictures of a question in full size, on a line of its own right above them. Without any there is no button. */
export function Opener({ question }: { question: Question }) {
  const { pigeon, state } = usePigeon();
  const shots = shotsOf(question);
  if (shots.length === 0) return null;
  const videos = shots.filter(({ media }) => media.kind === 'video').length;
  const words =
    shots.length === 1
      ? videos
        ? 'Play video'
        : 'Open picture'
      : videos === 0
        ? `Open ${shots.length} pictures`
        : `Open ${videos === shots.length ? `${videos} videos` : `all ${shots.length}`}`;
  return (
    <div className="@container mt-3.5">
      <Button
        data-opener
        className="flex min-h-8 gap-1.5 pr-2 pl-3 text-left text-small @max-[11.5rem]:pr-3 small:pr-2 small:pl-3"
        aria-keyshortcuts={[
          ariaKeys('full', state.settings),
          ariaKeys('look', state.settings),
        ]
          .filter(Boolean)
          .join(' ')}
        onClick={event =>
          // A click with the keyboard has no count.
          pigeon.dispatch({
            type: 'show',
            view: {
              kind: 'full',
              shot: firstShot(question),
              from: event.detail === 0 ? 'opener' : 'question',
            },
          })
        }
      >
        <ExpandIcon />
        {words}
        {/* Where Space would press something else or write, the one that works everywhere. In a very narrow column the words need the room. */}
        <span className="grid shrink-0 justify-items-end *:col-start-1 *:row-start-1 @max-[11.5rem]:hidden">
          <Key caps={caps('full', state.settings)} className="with-space" />
          <Key caps={caps('look', state.settings)} className="without-space" />
        </span>
      </Button>
    </div>
  );
}
