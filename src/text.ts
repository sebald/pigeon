import type { Answer, Question, Thread } from "./types.gen";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const sender = (question: Question) => `${question.session} · ${question.project}`;

export function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).map((word) => [...word][0]).join("").slice(0, 2).toUpperCase();
}

/** How long ago, short: "40 min", "3 h", "2 days". */
export function since(at: string, now: number): string {
  const ms = Math.max(0, now - Date.parse(at));
  if (ms < MINUTE) return "now";
  if (ms < HOUR) return `${Math.floor(ms / MINUTE)} min`;
  if (ms < DAY) return `${Math.floor(ms / HOUR)} h`;
  const days = Math.floor(ms / DAY);
  return days === 1 ? "1 day" : `${days} days`;
}

/** "answered 45 min ago" */
export function answeredAgo(at: string, now: number): string {
  const ago = since(at, now);
  return ago === "now" ? "answered just now" : `answered ${ago} ago`;
}

/** "today", "yesterday", "12 Dec" */
export function day(at: string, now: number): string {
  const midnight = (time: number) => new Date(time).setHours(0, 0, 0, 0);
  const days = Math.round((midnight(now) - midnight(Date.parse(at))) / DAY);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  return new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** What the user answered, in one line: `Use A, "but smaller"` */
export function answerLine(question: Question, answer: Pick<Answer, "option" | "note">): string {
  const option = question.options.find((o) => o.id === answer.option)?.button ?? answer.option;
  if (option && answer.note) return `${option}, "${answer.note}"`;
  return option ?? answer.note ?? "";
}

/** For pasting into a session: it may have forgotten the question, so everything goes along. */
export function answerToCopy({ number, question, answer }: Thread): string {
  const options = question.options.map((o) => `- ${o.id}: ${o.button}${o.caption ? ` (${o.caption})` : ""}`);
  return [
    `Answer to Pigeon question P${number} (${sender(question)}, work: ${question.work})`,
    `Question: ${question.title}`,
    `Context: ${question.context}`,
    options.length > 0 && `Options:\n${options.join("\n")}`,
    answer?.option && `My answer: ${answer.option}, "${answerLine(question, { option: answer.option, note: null })}"`,
    answer?.note && `${answer.option ? "My note" : "My answer"}: ${answer.note}`,
  ]
    .filter(Boolean)
    .join("\n");
}
