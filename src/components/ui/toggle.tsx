import { Toggle as TogglePrimitive } from '@base-ui/react/toggle';
import type { ComponentProps } from 'react';

import { Button } from './button';

type ButtonStyleProps = Pick<
  ComponentProps<typeof Button>,
  'variant' | 'size' | 'before' | 'after' | 'keys' | 'where' | 'otherwise'
>;

type Props = Omit<TogglePrimitive.Props, 'render' | 'children'> &
  ButtonStyleProps & {
    children?: ComponentProps<typeof Button>['children'];
  };

/** Two-state pressed button built on Base UI Toggle and Pigeon Button sizing. */
function Toggle({
  variant = 'ghost',
  size = 'bar',
  before,
  after,
  keys,
  where,
  otherwise,
  children,
  ...props
}: Props) {
  return (
    <TogglePrimitive
      nativeButton
      render={
        <Button
          variant={variant}
          size={size}
          before={before}
          after={after}
          keys={keys}
          where={where}
          otherwise={otherwise}
        />
      }
      {...props}
    >
      {children}
    </TogglePrimitive>
  );
}

export { Toggle };
