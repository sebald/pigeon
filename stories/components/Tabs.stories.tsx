import { useState } from 'react';

import preview from '../../.storybook/preview';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '../../src/components/ui/tabs';

const meta = preview.meta({
  title: 'Components/Input/Tabs',
  component: Tabs,
});

function Play() {
  const [value, setValue] = useState('inbox');
  return (
    <div className="p-8">
      <Tabs value={value} onValueChange={next => setValue(String(next))}>
        <TabsList activateOnFocus>
          <TabsTrigger
            value="inbox"
            className="h-9 px-3 data-active:bg-secondary"
          >
            Inbox
          </TabsTrigger>
          <TabsTrigger
            value="answered"
            className="h-9 px-3 data-active:bg-secondary"
          >
            Answered
          </TabsTrigger>
          <TabsTrigger
            value="unclaimed"
            className="h-9 px-3 data-active:bg-secondary"
          >
            Unclaimed
          </TabsTrigger>
        </TabsList>
        <TabsContent value="inbox" className="pt-3 text-small">
          Open questions waiting for you.
        </TabsContent>
        <TabsContent value="answered" className="pt-3 text-small">
          Questions you have already answered.
        </TabsContent>
        <TabsContent value="unclaimed" className="pt-3 text-small">
          Answers waiting for a session to pick them up.
        </TabsContent>
      </Tabs>
    </div>
  );
}

export const Default = meta.story({ name: 'Tabs', render: () => <Play /> });
