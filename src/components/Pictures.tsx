import { usePigeon } from "../context";
import { fullSizeShots, isPixelArt, type Layout, type Shot } from "../pictures";
import type { Question } from "../types.gen";
import { AnswerButton } from "./AnswerButton";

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
  const { pigeon, picture } = usePigeon();
  const full = fullSizeShots(question);

  return (
    <ul
      ref={ref}
      // use-plan.ts knows these margins.
      className="mt-5 mb-2 grid gap-x-5 gap-y-3.5"
      style={plan && { gridTemplateColumns: `repeat(${plan.columns}, minmax(0, 1fr))`, maxWidth: plan.width }}
    >
      {shots.map(({ media, option, label }, i) => {
        const recommended = taken === undefined && option !== null && option.id === question.recommend?.option;
        const yours = option !== null && option.id === taken;
        const size = plan?.sizes[i];
        const image = size && (
          <img
            src={picture(media.path)}
            alt={media.alt}
            style={size}
            className={`mx-auto ${isPixelArt(media) ? "[image-rendering:pixelated]" : ""}`}
          />
        );
        return (
          <li key={option?.id ?? `loose-${i}`} data-option={option?.id} className="min-w-0">
            <figure>
              <div
                className={`flex rounded-picture bg-muted ${recommended ? "ringed outline-3 outline-offset-3 outline-recommend" : yours ? "outline-3 outline-offset-3 outline-answered" : ""}`}
                style={{ height: plan?.box }}
              >
                {media.kind === "video" ? (
                  <video
                    src={picture(media.path)}
                    aria-label={media.alt}
                    controls
                    loop
                    muted
                    playsInline
                    className="m-auto max-h-full max-w-full rounded-picture"
                  />
                ) : (
                  <button
                    type="button"
                    data-stop={option?.id}
                    data-shot={full.findIndex((shot) => shot.media === media)}
                    // The glow goes around the ring of the recommended one, so that both are seen.
                    data-heavy
                    className={`pressable grid w-full cursor-zoom-in place-items-center overflow-hidden rounded-picture ${recommended || yours ? "outline-offset-6" : ""}`}
                    onClick={(event) =>
                      pigeon.dispatch({
                        type: "show",
                        view: {
                          kind: "full",
                          shot: full.findIndex((shot) => shot.media === media),
                          // A click with the keyboard has no count.
                          from: event.detail === 0 ? "picture" : "question",
                        },
                      })
                    }
                  >
                    {image}
                    <span className="sr-only">, show in full size</span>
                  </button>
                )}
              </div>
              {option && (
                <figcaption className="flex min-h-12 flex-wrap items-center gap-x-[9px] gap-y-1 pt-3 pl-0.5 small:gap-x-1.5 small:pl-1.5">
                  <b className="font-bold">
                    {label}
                    {recommended && option.caption && `, ${option.caption}`}
                  </b>
                  {recommended ? (
                    <span className="font-bold text-recommend">Recommended</span>
                  ) : (
                    option.caption && <span className="text-muted-foreground">{option.caption}</span>
                  )}
                  {yours && <span className="font-bold text-answered">You chose this</span>}
                  {taken === undefined && <AnswerButton option={option} recommended={recommended} meant={option.id === meant} className="ml-auto" />}
                </figcaption>
              )}
            </figure>
          </li>
        );
      })}
    </ul>
  );
}
