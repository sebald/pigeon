import { cn } from '@/lib/utils';

import { Grow } from './Grow';

/** How many are waiting. A new number glides in, and the pill gets as wide as it needs. */
export function Count({
  of,
  className = '',
  said,
}: {
  of: number;
  className?: string;
  said?: string;
}) {
  return (
    <span
      className={cn(
        'inline-block rounded-full bg-secondary text-center text-tag font-bold whitespace-nowrap text-foreground',
        className,
      )}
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
