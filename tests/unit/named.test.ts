import type { ComponentProps } from 'react';
import { expect, test } from 'vitest';

import type { Segmented } from '../../src/components/ui/segmented';
import type { Switch } from '../../src/components/ui/switch';

/** The type check fails if one of the errors is gone. */
test('a control without a name for screen readers is a type error', () => {
  const onSwitch = { checked: true, onChange() {} };
  const onSegmented = { value: 'a', choices: [], onChange() {} };
  const named: ComponentProps<typeof Switch>[] = [
    { ...onSwitch, 'aria-label': 'Letters' },
    { ...onSwitch, 'aria-labelledby': 'name' },
    // @ts-expect-error -- no name
    onSwitch,
  ];
  const choices: ComponentProps<typeof Segmented<string>>[] = [
    { ...onSegmented, 'aria-labelledby': 'name' },
    // @ts-expect-error -- no name
    onSegmented,
  ];
  expect([named, choices]).toHaveLength(2);
});
