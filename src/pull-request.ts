import type { Option, Question } from './types.gen';

export const MERGE_NOTE =
  'Wait for CI. Merge this PR without asking again only if CI passes on the approved commit and required reviews pass.';

// Before a PR exists there's no pullRequest URL. Recognize the action in
// the prompt or button, never infer approval from a recommendation.
export function offersMerge(question: Question, option: Option): boolean {
  if (question.several || question.parts.length) return false;
  const action = /\b(?:open|create|make|raise|submit|send|merge|do|put up)\b/i;
  const pr = /\b(?:PR|pull request|merge request)\b/i;
  const label = [option.button, option.confirm?.title].join(' ');
  const prompt = option.id === 'yes' ? question.title + ' ' + label : label;
  return (
    (option.id === 'yes' || /^[A-G]$/.test(option.id)) &&
    (question.pullRequest !== null ||
      pr.test(prompt) ||
      /\bmerge #\d+/i.test(prompt)) &&
    action.test(prompt) &&
    !/\b(?:draft|close|delete|revert)\b/i.test(prompt)
  );
}

export function confirmation(question: Question, option: Option) {
  if (option.confirm) return option.confirm;
  if (!offersMerge(question, option)) return null;
  return { title: question.title, text: option.button };
}
