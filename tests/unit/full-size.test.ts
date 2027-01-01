import { expect, test } from 'vitest';

import { answersFor, canSee } from '../../src/full-size';
import type { Media, Option, Question } from '../../src/types.gen';

const media: Media = {
  path: 'a.png',
  alt: 'A',
  kind: 'image',
  width: 10,
  height: 10,
};
const option = (id: string, picture = false): Option => ({
  id,
  button: id,
  caption: null,
  explanation: null,
  text: null,
  media: picture ? media : null,
  confirm: null,
});
const question = (more: Partial<Question>): Question => ({
  sessionId: null,
  session: 's',
  project: 'p',
  work: 'w',
  title: 't',
  context: 'c',
  text: null,
  options: [],
  several: false,
  recommend: null,
  parts: [],
  blocked: false,
  visual: true,
  media: [],
  facts: [],
  pullRequest: null,
  details: null,
  ...more,
});
const best = (id: string) => ({
  option: id,
  options: [],
  short: 's',
  reason: 'r',
});
const ids = ({ near }: ReturnType<typeof answersFor>) =>
  near.map(({ id }) => id);

test('a picture of an answer: that one has the button and Cmd + Return, the rest is in the list', () => {
  const q = question({
    options: [option('today', true), option('A', true), option('no')],
    recommend: best('A'),
  });
  const answers = answersFor(q, 0);
  expect([ids(answers), answers.meant, answers.list]).toEqual([
    ['today'],
    'today',
    true,
  ]);
  expect(canSee(answers, 'today')).toBe(true);
  expect(canSee(answers, 'A')).toBe(false);
});

test('a picture of no answer: up to three stand there, Cmd + Return takes the recommended one', () => {
  const few = answersFor(
    question({
      media: [media],
      options: [option('yes'), option('no')],
      recommend: best('no'),
    }),
    0,
  );
  expect([ids(few), few.meant, few.list]).toEqual([['yes', 'no'], 'no', false]);
  const many = answersFor(
    question({
      media: [media],
      options: ['A', 'B', 'C', 'D'].map(id => option(id)),
      recommend: best('B'),
    }),
    0,
  );
  expect([ids(many), many.meant, many.list]).toEqual([['B'], 'B', true]);
});

test('several are only in the list, parts and own words are answered in the question', () => {
  const several = answersFor(
    question({
      media: [media],
      several: true,
      options: [option('A'), option('B')],
    }),
    0,
  );
  expect(several).toEqual({ near: [], list: true, meant: null, back: false });
  expect(answersFor(question({ media: [media] }), 0).back).toBe(true);
  const part = {
    title: 't',
    context: 'c',
    options: [option('A'), option('B')],
    recommend: best('A'),
  };
  expect(
    answersFor(question({ media: [media], parts: [part, part] }), 0).back,
  ).toBe(true);
});

test('a text of an answer is like a picture of one, also if there are only two', () => {
  const texts = ['A', 'B'].map(id => ({ ...option(id), text: `Text ${id}` }));
  const answers = answersFor(
    question({ options: [...texts, option('no')], recommend: best('A') }),
    1,
  );
  expect([ids(answers), answers.meant, answers.list]).toEqual([
    ['B'],
    'B',
    true,
  ]);
});
