import { usePigeon } from "../context";
import { day } from "../text";
import type { Question, Thread } from "../types.gen";
import { Folded } from "./Folded";

/** What a question can bring along, the same while it waits and after it was answered. */

export const Draft = ({ text }: { text: string }) => (
  <section aria-label="Text to check" className="my-4 max-w-[47.5rem] rounded-field bg-muted px-4 py-3.5 whitespace-pre-line">
    {text}
  </section>
);

export const Facts = ({ facts }: { facts: Question["facts"] }) => (
  <dl className="mt-[15px] mb-[13px] grid max-w-[47.5rem] grid-cols-[10rem_minmax(0,1fr)] rounded-field bg-muted px-4 py-2 narrow:grid-cols-[minmax(0,1fr)]">
    {facts.map(([name, value], i) => (
      <div key={i} className="contents">
        <dt className="py-1.5 pr-3 text-muted-foreground narrow:pb-0">{name}</dt>
        <dd className="py-1.5 narrow:pt-0">{value}</dd>
      </div>
    ))}
  </dl>
);

/** Folded away: details and what was written before. */
export function Behind({ thread }: { thread: Thread }) {
  const { question, history } = thread;
  return (
    <>
      {question.details && (
        <Folded title="More details">
          <p className="mt-1 max-w-[76ch] whitespace-pre-line">{question.details}</p>
        </Folded>
      )}
      {history.length > 0 && (
        <Folded title={history.length === 1 ? "1 earlier message" : `${history.length} earlier messages`}>
          <History thread={thread} />
        </Folded>
      )}
    </>
  );
}

function History({ thread }: { thread: Thread }) {
  const { picture, now } = usePigeon();
  return (
    <ol className="mt-1.5 mb-1 rounded-field bg-muted px-4 py-1.5">
      {thread.history.map((message, i) => (
        <li
          key={i}
          className="grid grid-cols-[6.875rem_minmax(0,1fr)_auto] gap-x-3.5 py-[7px] narrow:grid-cols-[minmax(0,1fr)_auto]"
        >
          <b className="font-bold">{message.from === "user" ? "You" : thread.question.session}</b>
          <div className="narrow:order-1 narrow:col-span-2">
            <p className="whitespace-pre-line">{message.text}</p>
            {message.media.some((media) => media.kind === "image") && (
              <div className="mt-[5px] flex flex-wrap gap-1.5">
                {message.media
                  .filter((media) => media.kind === "image")
                  .map((media, n) => (
                    <img
                      key={n}
                      src={picture(media.path)}
                      alt={media.alt}
                      className={`rounded-lg bg-background p-[3px] ${media.width > media.height ? "w-[78px]" : "w-[39px]"}`}
                    />
                  ))}
              </div>
            )}
          </div>
          <span className="text-muted-foreground">{day(message.at, now)}</span>
        </li>
      ))}
    </ol>
  );
}
