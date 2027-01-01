import { expect, test } from 'vitest';

import { kindOf } from '../../src/kinds';
import { offersMerge } from '../../src/pull-request';
import type { Question } from '../../src/types.gen';
import { option, thread } from './fixtures';

const kind = (question: Partial<Question>) =>
  kindOf(thread(1, {}, question).question);
const final = option('yes', {
  confirm: { title: 'Merge?', text: "It can't be undone." },
});

test('the icon follows from what the question asks for', () => {
  expect(kind({})).toBe('choice');
  expect(kind({ options: [option('yes'), option('no')] })).toBe('yesNo');
  expect(kind({ options: [option('yes'), option('no'), option('show')] })).toBe(
    'yesNo',
  );
  expect(kind({ options: [option('A'), option('no')] })).toBe('choice');
  expect(kind({ several: true })).toBe('several');
  expect(kind({ options: [] })).toBe('ownWords');
  expect(
    kind({
      options: [],
      parts: [
        {
          title: '',
          context: null,
          options: [option('A'), option('B')],
          recommend: { option: 'A', options: [], short: '', reason: '' },
        },
      ],
    }),
  ).toBe('parts');
  expect(kind({ options: [option('done'), option('no')] })).toBe('onlyYou');
  expect(kind({ text: 'Good catch!' })).toBe('text');
  expect(
    kind({
      options: [option('A', { text: 'One' }), option('B', { text: 'Two' })],
    }),
  ).toBe('text');
  expect(kind({ options: [final, option('no')] })).toBe('final');
  expect(kind({ pullRequest: 'https://github.com/a/b/pull/1' })).toBe(
    'pullRequest',
  );
});

test('what needs the most care wins', () => {
  expect(kind({ options: [final, option('no')], text: 'A post' })).toBe(
    'final',
  );
  expect(
    kind({
      options: [final, option('no')],
      pullRequest: 'https://github.com/a/b/pull/1',
    }),
  ).toBe('pullRequest');
});

test('merge consent belongs only to a PR action', () => {
  const question = thread(1, {}, { title: 'Should I do a PR?' }).question;
  expect(offersMerge(question, option('yes'))).toBe(true);
  for (const id of ['no', 'comments', 'show', 'change', 'done', 'A'])
    expect(offersMerge(question, option(id))).toBe(false);
  expect(offersMerge(question, option('A', { button: 'Open PR' }))).toBe(true);
  expect(
    offersMerge({ ...question, title: 'Open a draft PR?' }, option('yes')),
  ).toBe(false);
  expect(offersMerge({ ...question, title: 'Merge the layers?' }, final)).toBe(
    false,
  );
});
