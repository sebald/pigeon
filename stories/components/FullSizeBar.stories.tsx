import preview from '../../.storybook/preview';
import { FullSizeBar, Picker } from '../../src/components/FullSizeBar';
import { Dialog } from '../../src/components/ui/dialog';
import type { Scene } from '../../src/demo';
import { Alone, useThread } from '../Playground';

const meta = preview.meta({
  title: 'Patterns/Full size/Bar in full size',
  component: FullSizeBar,
});

function Play({ of, label }: { of: number; label: string }) {
  const thread = useThread(of);
  if (!thread) return <p className="p-8">Sent.</p>;
  const view = { kind: 'full', shot: 0, from: 'question' } as const;
  return (
    <Dialog open>
      {/* Its list opens upwards. */}
      <div className="pt-[25rem]">
        <FullSizeBar thread={thread} view={view} height={400}>
          <Picker label={label} thread={thread} view={view} />
        </FullSizeBar>
      </div>
    </Dialog>
  );
}
const alone = (scene: Scene, of: number, label: string) => (
  <Alone scene={scene} open={of}>
    <Play of={of} label={label} />
  </Alone>
);
/** What one goes through, the title and the answer. The violet letter is the recommended one. */
export const Pictures = meta.story({
  name: 'Below a picture',
  render: () => alone('wide', 40, 'Pictures'),
});
export const Texts = meta.story({
  name: 'Below a text',
  render: () => alone('texts', 91, 'Texts'),
});
