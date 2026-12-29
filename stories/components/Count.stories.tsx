import { useState } from 'react';

import preview from '../../.storybook/preview';
import { Count } from '../../src/components/Count';
import { Do } from '../Playground';

const meta = preview.meta({
  title: 'Components/Content/Count',
  component: Count,
});

function Play() {
  const [of, setOf] = useState(9);
  return (
    <div className="flex items-center gap-3 p-8">
      <Do onClick={() => setOf(of + 1)}>One more</Do>
      <Do onClick={() => setOf(Math.max(1, of - 1))}>One less</Do>
      <Count of={of} className="px-[9px] py-0.5" />
    </div>
  );
}
export const Default = meta.story({ name: 'Count', render: () => <Play /> });
