import type {
  Answer,
  Option,
  Part,
  PartAnswer,
  Question,
  Recommend,
  Thread,
} from './types.gen';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const sender = (question: Question) =>
  `${question.session} · ${question.project}`;

/** How long ago, short: "40 min", "3 h", "2 days". */
export function since(at: string, now: number): string {
  const ms = Math.max(0, now - Date.parse(at));
  if (ms < MINUTE) return 'now';
  if (ms < HOUR) return `${Math.floor(ms / MINUTE)} min`;
  if (ms < DAY) return `${Math.floor(ms / HOUR)} h`;
  const days = Math.floor(ms / DAY);
  return days === 1 ? '1 day' : `${days} days`;
}

/** "answered 45 min ago" */
export function answeredAgo(at: string, now: number): string {
  const ago = since(at, now);
  return ago === 'now' ? 'answered just now' : `answered ${ago} ago`;
}

/** "today", "yesterday", "12 Dec" */
export function day(at: string, now: number): string {
  const midnight = (time: number) => new Date(time).setHours(0, 0, 0, 0);
  const days = Math.round((midnight(now) - midnight(Date.parse(at))) / DAY);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return new Date(at).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
  });
}

/** "18:05" */
export const clock = (at: string) =>
  new Date(at).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  });

/** The button that sends several answers together. */
export const sendWords = ({ parts, options }: Question, ticked: number) =>
  parts.length > 0
    ? `Send all ${parts.length} answers`
    : ticked > 0
      ? `Send ${ticked} of ${options.length}`
      : 'None of them';

const buttonOf = (options: Option[], id: string) =>
  options.find(o => o.id === id)?.button ?? id;
const withNote = (button: string | null, note: string | null) =>
  button && note ? `${button}, "${note}"` : (button ?? note ?? '');

/** The answer to one of several parts: `The problem, "but shorter"` */
export const partWords = (part: Part, { option, note }: PartAnswer): string =>
  withNote(option && buttonOf(part.options, option), note);

/** What the user answered: `Use A, "but smaller"`. One line for each part, if there are some. */
export function answerLine(
  question: Question,
  {
    option,
    options,
    parts,
    note,
  }: Omit<Answer, 'revision' | 'at' | 'deliverAt'>,
): string {
  if (parts.length > 0) {
    const lines = question.parts.flatMap((part, i) =>
      parts[i] ? [`${part.title} ${partWords(part, parts[i])}`] : [],
    );
    return [...lines, ...(note ? [`"${note}"`] : [])].join('\n');
  }
  if (options)
    return withNote(
      options.map(id => buttonOf(question.options, id)).join(', ') ||
        'None of them',
      note,
    );
  return withNote(option && buttonOf(question.options, option), note);
}

/** What was chosen and written, where it is read again: `The problem, “but shorter”` */
export const said = (chosen: string | null, note: string | null): string =>
  chosen && note
    ? `${chosen}${/[.!?]$/.test(chosen) ? '' : ','} “${note}”`
    : (chosen ?? (note === null ? '' : `“${note}”`));

export const partSaid = (part: Part, { option, note }: PartAnswer): string =>
  said(option && buttonOf(part.options, option), note);

/**
 * What the user chose, in words that still say something later: "A: Tall top hat" instead of "Use A".
 * null: nothing, they only wrote something.
 */
export function chosenWords(
  { options, parts }: Question,
  answer: Answer,
): string | null {
  if (parts.length > 0)
    return parts
      .flatMap((part, i) =>
        answer.parts[i] ? [partSaid(part, answer.parts[i])] : [],
      )
      .join(' · ');
  if (answer.options)
    return (
      answer.options.map(id => buttonOf(options, id)).join(', ') ||
      'None of them'
    );
  if (answer.option === null) return null;
  const option = options.find(o => o.id === answer.option);
  // Of a text to choose from it is what the session says about it.
  const words =
    option && (option.caption ?? (option.text ? option.explanation : null));
  return words && option.id !== 'today'
    ? `${option.id}: ${words}`
    : buttonOf(options, answer.option);
}

/** Everything that may be taken for the end of a line, as in text.rs. */
const LINE_END = /\r\n|[\n\r\v\f\u0085\u2028\u2029]/g;
const listed = (options: Option[]) =>
  options
    .map(
      o =>
        `- ${o.id}: ${o.button}${o.caption ? ` (${o.caption})` : ''}${o.explanation ? `, ${o.explanation}` : ''}${o.text ? `\n  Text: ${o.text.replace(LINE_END, '\n    ')}` : ''}`,
    )
    .join('\n');
const advice = (recommend: Recommend | null) =>
  recommend && `Recommended: ${recommend.short} ${recommend.reason}`;

/** For pasting into a session: it may have forgotten the question, so everything goes along. */
export function answerToCopy({ number, question, answer }: Thread): string {
  const { options, parts, text, recommend } = question;
  return [
    `Answer to Pigeon question P${number} (${sender(question)}, work: ${question.work})`,
    `Question: ${question.title}`,
    `Context: ${question.context}`,
    text && `Text to check:\n${text}`,
    options.length > 0 && `Options:\n${listed(options)}`,
    advice(recommend),
    ...parts.map(
      (part, i) => `Part ${i + 1}: ${part.title}\n${listed(part.options)}`,
    ),
    answer?.option &&
      `My answer: ${answer.option}, "${buttonOf(options, answer.option)}"`,
    answer?.options &&
      `My answer: ${answer.options.map(id => `${id}, "${buttonOf(options, id)}"`).join('; ') || 'none of them'}`,
    ...(answer?.parts ?? []).map(({ option, note }, i) =>
      [
        `My answer to part ${i + 1}: `,
        option && `${option}, "${buttonOf(parts[i]?.options ?? [], option)}"`,
        option && note && ', ',
        note && `in my own words: ${note}`,
      ]
        .filter(Boolean)
        .join(''),
    ),
    answer?.note &&
      `${answer.option || answer.options || answer.parts.length > 0 ? 'My note' : 'My answer'}: ${answer.note}`,
  ]
    .filter(Boolean)
    .join('\n');
}
