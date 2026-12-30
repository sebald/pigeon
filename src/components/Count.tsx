import { badgeVariants } from '@/components/ui/badge';

import { Grow } from './Grow';

/** How many are waiting. A new number glides in, and the pill gets as wide as it needs. */
export function Count({
  of,
  className,
  said,
}: {
  of: number;
  className?: string;
  said?: string;
}) {
  return (
    <span
      className={badgeVariants({
        variant: 'neutral',
        size: 'sm',
        className: [
          'inline-block px-0 py-0 text-center whitespace-nowrap',
          className,
        ],
      })}
    >
      <Grow side="width" as="span" className="block">
        <span key={of} className="glides inline-block">
          {of}
        </span>
        {said && <span className="sr-only">{said}</span>}
      </Grow>
    </span>
  );
}
