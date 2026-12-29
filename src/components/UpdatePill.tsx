import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import { usePigeon } from '../context';

/** Only there when a new version is loaded. It waits until the user has time. */
export function UpdatePill() {
  const { pigeon, state } = usePigeon();
  if (state.update?.state !== 'ready') return null;
  return (
    <button
      type="button"
      // Space and Return press it, see use-keys.ts.
      data-plain
      aria-label="Restart to update"
      title={`Pigeon ${state.update.next} is ready`}
      className={cn(
        buttonVariants({ variant: 'default' }),
        'glides min-h-7 px-3 text-small',
      )}
      onClick={() => pigeon.restart()}
    >
      {/* The button for the list is beside it, in a small window there isn't room for both. */}
      <span className="small:hidden">Restart to update</span>
      <span className="hidden small:inline">Update</span>
    </button>
  );
}
