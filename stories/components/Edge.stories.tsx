import preview from '../../.storybook/preview';
import { Edge } from '../../src/components/Edge';

const meta = preview.meta({
  title: 'Components/Containers/Edge',
  component: Edge,
});

/** Scroll: what goes on above or below is blurred and fades. */
export const Both = meta.story({
  name: 'Edge',
  render: () => (
    <main className="p-8">
      <div
        tabIndex={0}
        role="region"
        aria-label="Something long"
        className="scrolls h-80 max-w-md overflow-y-auto rounded-field px-4"
      >
        <Edge side="top" />
        {Array.from({ length: 24 }, (_, i) => (
          <p key={i} className="py-1.5">
            Line {i + 1}, long enough that the fade has something to do
          </p>
        ))}
        <Edge side="bottom" />
      </div>
    </main>
  ),
});
