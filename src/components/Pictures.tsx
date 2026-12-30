import { usePigeon } from '../context';
import { isPixelArt, type Layout, type Shot } from '../pictures';
import type { Question } from '../types.gen';
import { AnswerButton } from './AnswerButton';
import { useNoted } from './Noted';
import { Video } from './Video';

type Props = {
  question: Question;
  shots: Shot[];
  /** Sizes, once there is something to measure. */
  plan: Layout | undefined;
  /** The option that Cmd + Return would take. */
  meant: string | null;
  /** Already answered, with this one. Then it is marked, and nothing can be chosen. */
  taken?: string | null;
  ref: React.Ref<HTMLUListElement>;
};

export function Pictures({ question, shots, plan, meant, taken, ref }: Props) {
  const { pigeon, state, picture } = usePigeon();
  const noted = useNoted();

  return (
    <ul
      ref={ref}
      // use-plan.ts knows these margins.
      // Every tile has the same three rows: picture, words, answer. The longest words make the room for all beside them.
      className="mt-5 mb-2 grid gap-x-5"
      style={
        plan && {
          gridTemplateColumns: `repeat(${plan.columns}, minmax(0, 1fr))`,
          maxWidth: plan.width,
        }
      }
    >
      {shots.map(({ media, option, label }, i) => {
        const recommended =
          taken === undefined &&
          option !== null &&
          option.id === question.recommend?.option;
        const yours = option !== null && option.id === taken;
        const size = plan?.sizes[i];
        const src = picture(media.path);
        const opener = {
          type: 'button' as const,
          'data-stop': option?.id,
          'data-shot': i,
          // The glow goes around the ring of the recommended one, so that both are seen.
          'data-heavy': true,
          className: `pressable grid w-full cursor-zoom-in place-items-center overflow-hidden rounded-picture ${recommended || yours ? 'outline-offset-6' : ''}`,
          onClick: (event: React.MouseEvent) =>
            // A click with the keyboard has no count.
            pigeon.dispatch({
              type: 'show',
              view: {
                kind: 'full',
                shot: i,
                from: event.detail === 0 ? 'picture' : 'question',
              },
            }),
        };
        const image = size && (
          <img
            src={src}
            data-picture={src}
            alt={media.alt}
            style={size}
            className={`mx-auto ${isPixelArt(media) ? '[image-rendering:pixelated]' : ''}`}
          />
        );
        return (
          <li
            key={option?.id ?? `loose-${i}`}
            data-option={option?.id}
            className={`row-span-3 grid min-w-0 grid-rows-subgrid ${plan && i >= plan.columns ? 'pt-3.5' : ''}`}
          >
            <figure className="row-span-3 grid min-w-0 grid-rows-subgrid">
              <div
                className={`flex rounded-picture bg-muted ${recommended ? 'ringed outline-3 outline-offset-3 outline-recommend' : yours ? 'outline-3 outline-offset-3 outline-answered' : ''}`}
                style={{ height: plan?.box }}
              >
                {media.kind === 'video' ? (
                  <Video
                    src={src}
                    alt={media.alt}
                    style={size}
                    opener={opener}
                  />
                ) : (
                  <button {...opener}>
                    {image}
                    <span className="sr-only">, show in full size</span>
                  </button>
                )}
              </div>
              {option && (
                <figcaption
                  className={`row-span-2 grid gap-x-3 pt-3 ${plan?.beside ? 'grid-cols-[minmax(0,1fr)_fit-content(65%)] items-start' : 'grid-rows-subgrid'}`}
                >
                  <div
                    className={`min-w-0 wrap-break-word ${plan?.beside ? 'pt-[0.46875rem]' : ''}`}
                  >
                    <p className="flex flex-wrap gap-x-[9px]">
                      <b className="font-bold">{label}</b>
                      {recommended && (
                        <span className="font-bold text-recommend">
                          Recommended
                        </span>
                      )}
                      {yours && (
                        <span className="font-bold text-answered">
                          You chose this
                        </span>
                      )}
                    </p>
                    {option.caption && (
                      <p className="text-pretty text-muted-foreground">
                        {option.caption}
                      </p>
                    )}
                  </div>
                  {/* Beside the words "+ note" has its room from the start, so they never have to give way. */}
                  {taken === undefined && (
                    <AnswerButton
                      option={option}
                      recommended={recommended}
                      meant={option.id === meant}
                      settings={state.settings}
                      noted={noted}
                      onChoose={id => pigeon.choose(id)}
                      className={`justify-self-start ${plan?.beside ? 'keyed-right ml-(--note)' : 'mt-2'}`}
                    />
                  )}
                </figcaption>
              )}
            </figure>
          </li>
        );
      })}
    </ul>
  );
}
