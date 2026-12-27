import preview from "../../.storybook/preview";
import { Button } from "../../src/components/ui/button";
import { Key } from "../../src/components/Key";

const meta = preview.meta({
  title: "Basics/Button",
  component: Button,
  args: { children: "Use B", variant: "secondary" },
  argTypes: { variant: { control: "inline-radio", options: ["default", "secondary", "ghost"] } },
  decorators: [(Story) => <div className="grid min-h-dvh place-items-center bg-background"><Story /></div>],
});

/** For what the session recommends, at most one per question. */
export const Recommended = meta.story({ args: { variant: "default" } });
export const Plain = meta.story({});
/** Only inside a group, like the zoom in full size. */
export const Ghost = meta.story({
  render: () => (
    <div className="flex rounded-button bg-secondary p-[3px]">
      <Button variant="ghost" aria-pressed>A</Button>
      <Button variant="ghost" aria-pressed={false}>B</Button>
      <Button variant="ghost">Fit</Button>
    </div>
  ),
});
export const WithAKey = meta.story({ render: (args) => <Button {...args}>Use B <Key caps={["⌘", "↵"]} /></Button> });
export const Disabled = meta.story({ args: { disabled: true, children: "Send" } });
