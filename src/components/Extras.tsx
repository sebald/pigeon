import type { Question } from '../types.gen';
import { Folded } from './Folded';

/** What a question can bring along, the same while it waits and after it was answered. */

/** `text-start`, because in a list item WebKit passes on `left`. */
export const Draft = ({ text }: { text: string }) => (
  <section
    aria-label="Text to check"
    className="my-4 max-w-[47.5rem] rounded-field bg-muted px-4 py-3.5 text-start whitespace-pre-line [unicode-bidi:plaintext]"
  >
    {text}
  </section>
);

export const Facts = ({ facts }: { facts: Question['facts'] }) => (
  <dl className="my-4 grid max-w-[47.5rem] grid-cols-[10rem_minmax(0,1fr)] rounded-field bg-muted px-4 py-2 narrow:grid-cols-[minmax(0,1fr)]">
    {facts.map(([name, value], i) => (
      <div key={i} className="contents">
        <dt className="py-1.5 pr-3 text-muted-foreground narrow:pb-0">
          {name}
        </dt>
        <dd className="py-1.5 narrow:pt-0">{value}</dd>
      </div>
    ))}
  </dl>
);

/** Folded away, most people don't need it. */
export const Details = ({ question }: { question: Question }) =>
  question.details && (
    <Folded title="More details">
      <p className="mt-1 max-w-[76ch] whitespace-pre-line">
        {question.details}
      </p>
    </Folded>
  );
