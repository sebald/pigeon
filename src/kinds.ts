import type { Question } from './types.gen';

export type Kind =
  | 'pullRequest'
  | 'final'
  | 'text'
  | 'onlyYou'
  | 'ownWords'
  | 'several'
  | 'parts'
  | 'yesNo'
  | 'choice';

/**
 * What a question asks of the user, read from the question itself: the sessions
 * don't send it, so it is never wrong. What needs the most care comes first.
 */
export function kindOf({
  pullRequest,
  options,
  text,
  several,
  parts,
}: Question): Kind {
  if (pullRequest) return 'pullRequest';
  if (options.some(option => option.confirm)) return 'final';
  if (text || options.some(option => option.text)) return 'text';
  if (options.some(option => option.id === 'done')) return 'onlyYou';
  if (parts.length > 0) return 'parts';
  if (options.length === 0) return 'ownWords';
  if (several) return 'several';
  return ['yes', 'no'].every(id => options.some(option => option.id === id))
    ? 'yesNo'
    : 'choice';
}
