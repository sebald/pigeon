import type { Draft } from '../state';
import { Callout } from './Callout';
import { Folded } from './Folded';

type Props = {
  change: string | null;
  recent: boolean;
  notes: Draft['previous'];
};

/** Keep the reason for the change and any old notes together. */
export function QuestionUpdate({ change, recent, notes }: Props) {
  if (!change && !notes) return null;
  const one = notes?.length === 1;
  return (
    <Callout
      aria-label="Question updated"
      variant={change ? 'info' : 'note'}
      title={
        change
          ? recent
            ? 'Changed just now'
            : 'Changed'
          : one
            ? 'Earlier note'
            : 'Earlier notes'
      }
      className="mt-3 max-w-[47.5rem]"
    >
      {change && (
        <p>
          {change}
          {!notes && ' Your answer counts for this version.'}
        </p>
      )}
      {notes && (
        <>
          <p className={change ? 'mt-1' : ''}>
            {one
              ? "We kept your earlier note. It won't be sent with your new answer."
              : "We kept your earlier notes. They won't be sent with your new answer."}
          </p>
          <Folded title={one ? 'View my note' : 'View my notes'}>
            <dl className="max-w-[76ch] select-text">
              {notes.map(({ title, note }, i) => (
                <div key={i} className="mb-1 not-first:mt-3">
                  <dt className="font-semibold">{title}</dt>
                  <dd className="whitespace-pre-wrap">{note}</dd>
                </div>
              ))}
            </dl>
          </Folded>
        </>
      )}
    </Callout>
  );
}
