import { expect, test } from 'vitest';

import { firstShot, shots } from '../../src/pictures';
import type { Media } from '../../src/types.gen';
import { option, thread } from './fixtures';

const media = (path: string, kind: Media['kind'] = 'image'): Media => ({
  path,
  alt: path,
  kind,
  width: 10,
  height: 10,
});

test('pictures and videos keep their order in the question, those of the options come after the loose ones', () => {
  const mixed = thread(
    1,
    {},
    {
      media: [media('1'), media('2', 'video'), media('3')],
      options: [
        { ...option('today'), media: media('4') },
        option('B'),
        { ...option('A'), media: media('5', 'video') },
      ],
      recommend: { option: 'A', options: [], short: 'A.', reason: '' },
    },
  ).question;
  expect(shots(mixed).map(({ media, label }) => [media.path, label])).toEqual([
    ['1', 'Picture 1'],
    ['2', 'Video'],
    ['3', 'Picture 2'],
    ['4', 'Today'],
    ['5', 'A'],
  ]);
  expect(firstShot(mixed)).toBe(4);
});
