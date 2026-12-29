import type { ReactNode } from 'react';

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';

import { run } from '../spring';
import { MoreIcon } from './Icons';

/** Something most people don't need, like details. */
export function Folded({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <Collapsible
      className="mt-0.5"
      onOpenChange={(open, { event }) =>
        open &&
        event.target instanceof Element &&
        follow(event.target.closest('[data-slot=collapsible-trigger]')!)
      }
    >
      <CollapsibleTrigger className="-ml-2.5">
        {title}
        <MoreIcon className="size-3.5" />
      </CollapsibleTrigger>
      {/* use-plan.ts leaves it out, so the pictures keep their size. */}
      <CollapsibleContent data-folded>
        <div className="pt-1">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  );
}

/** What opens below the edge comes into view while it opens. */
function follow(trigger: Element) {
  let left = 0.35;
  run(seconds => {
    trigger.parentElement
      ?.querySelector('[data-folded]')
      ?.scrollIntoView({ block: 'nearest' });
    return (left -= seconds) > 0;
  });
}
