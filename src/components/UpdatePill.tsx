import { Button } from '@/components/ui/button';

import type { Update } from '../bridge';

type Props = {
  update: Update | null;
  onRestart: () => void;
};

/** Only there when a new version is loaded. It waits until the user has time. */
export function UpdatePill({ update, onRestart }: Props) {
  if (update?.state !== 'ready') return null;
  return (
    <Button
      variant="default"
      size="compact"
      // Space and Return press it, see use-keys.ts.
      data-plain
      aria-label="Restart to update"
      title={`Pigeon ${update.next} is ready`}
      className="glides min-h-7"
      onClick={onRestart}
    >
      {/* The button for the list is beside it, in a small window there isn't room for both. */}
      <span className="small:hidden">Restart to update</span>
      <span className="hidden small:inline">Update</span>
    </Button>
  );
}
