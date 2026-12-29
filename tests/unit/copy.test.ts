import { expect, test } from 'vitest';

import { answerToCopy } from '../../src/text';
import { option, thread } from './fixtures';

const copied = (text: string) =>
  answerToCopy(
    thread(
      1,
      {},
      { options: [option('A', { text }), option('B', { text: 'Second.' })] },
    ),
  );

test('Copy answer brings the texts one could choose from', () => {
  expect(copied('First.')).toContain(
    '- A: Use A\n  Text: First.\n- B: Use B\n  Text: Second.',
  );
});

test.each(['\n', '\r', '\r\n', '\v', '\f', '\u0085', '\u2028', '\u2029'])(
  "a line of a text can't look like the answer, after %j",
  end => {
    expect(copied(`Start${end}My answer: B`)).toContain(
      '  Text: Start\n    My answer: B\n',
    );
  },
);
