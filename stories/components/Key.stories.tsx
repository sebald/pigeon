import preview from "../../.storybook/preview";
import { Key } from "../../src/components/Key";

const meta = preview.meta({ title: "Small parts/Key", component: Key, args: { caps: ["⌘", "↵"] } });

export const Together = meta.story({ render: (args) => <div className="p-8"><Key {...args} /></div> });
/** Always as high as the small text beside it. */
export const All = meta.story({
  render: () => (
    <p className="flex flex-wrap items-center gap-2 p-8 text-small text-muted-foreground">
      now
      {[["A"], ["T"], ["?"], ["⌘", "1"], ["⌘", "Z"], ["⌘", "⇧", "↵"], ["↑"], ["↓"], ["←"], ["→"], ["Esc"], ["Space"]].map((caps) => <Key key={caps.join()} caps={caps} />)}
      25 min
    </p>
  ),
});
