import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

import { buttonVariants } from '../../src/components/ui/button';
import { cn, cva, cx, getSchema } from '../../src/lib/utils';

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
  expect(cx('px-2', 'px-4')).toBe('px-4');
});

test('cva merges through Pigeon twMerge and supports composes and getSchema', () => {
  const pill = cva({
    base: 'rounded-full px-3 text-tag',
    variants: {
      tone: {
        neutral: 'bg-secondary text-foreground',
        blocked: 'bg-blocked text-on-blocked',
      },
    },
    defaultVariants: { tone: 'neutral' },
  });
  const loudPill = cva({
    composes: [pill],
    base: 'font-bold',
    variants: {
      size: {
        sm: 'px-2 text-key',
        md: 'px-4 text-small',
      },
    },
    defaultVariants: { size: 'sm' },
  });

  expect(pill({ className: 'text-key-ink' })).toBe(
    'rounded-full px-3 text-tag bg-secondary text-key-ink',
  );
  expect(loudPill({ tone: 'blocked', size: 'md', className: 'px-5' })).toBe(
    'rounded-full bg-blocked text-on-blocked font-bold text-small px-5',
  );

  const schema = getSchema(buttonVariants);
  expect(schema.variant.defaultValue).toBe('secondary');
  expect(schema.variant.values).toEqual([
    'default',
    'secondary',
    'strong',
    'muted',
    'toast',
    'ghost',
    'ghost-recommend',
  ]);
  expect(schema.size.defaultValue).toBe('default');
  expect(schema.size.values).toContain('compact');
  expect(schema.size.values).toContain('xs');
  expect(schema.size.values).toContain('icon-sm');
});
