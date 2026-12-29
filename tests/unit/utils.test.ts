import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

import { cn } from '../../src/lib/utils';

const sizes = [
  ...readFileSync('src/app.css', 'utf8').matchAll(/^  --text-([\w-]+?): /gm),
]
  .map(([, name]) => name!)
  .filter(name => !name.includes('--'));

test('a text size stays when a colour follows, and the last size wins', () => {
  expect(sizes).toContain('key');
  for (const size of sizes) {
    expect(cn(`text-${size}`, 'text-key-ink')).toBe(
      `text-${size} text-key-ink`,
    );
    expect(cn('text-sm', `text-${size}`)).toBe(`text-${size}`);
  }
});
