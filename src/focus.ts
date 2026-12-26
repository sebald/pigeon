export const QUESTION = "question";
export const NOTE = "note";

export const questionElement = () => document.getElementById(QUESTION);

export function focusQuestion() {
  questionElement()?.focus();
}

export function focusNote(): boolean {
  const note = document.getElementById(NOTE);
  note?.focus();
  return note !== null;
}
