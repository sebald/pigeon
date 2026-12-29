import { useState } from 'react';

import preview from '../../.storybook/preview';
import { Grow } from '../../src/components/Grow';
import { Do } from '../Playground';

const meta = preview.meta({ title: 'Motion/Grow', component: Grow });

function Play() {
  const [lines, setLines] = useState(1);
  return (
    <div className="grid justify-items-start gap-4 p-8">
      <div className="flex gap-2">
        <Do onClick={() => setLines(lines + 2)}>More</Do>
        <Do onClick={() => setLines(1)}>Less</Do>
      </div>
      <Grow className="rounded-field bg-muted" inner="px-4 py-3">
        {Array.from({ length: lines }, (_, i) => (
          <p key={i}>Line {i + 1}</p>
        ))}
      </Grow>
      <p>What is below is pushed along.</p>
    </div>
  );
}
/** Whatever changes its size goes there instead of jumping. */
export const Height = meta.story({ name: 'Grow', render: () => <Play /> });
