import preview from "../../.storybook/preview";
import { useState } from "react";
import { Segmented } from "../../src/components/ui/segmented";
import { Key } from "../../src/components/Key";

const meta = preview.meta({ title: "Components/Input/Segmented", component: Segmented });

function Play({ keys = false }) {
  const [value, setValue] = useState("a");
  const choices = keys
    ? [{ value: "a", label: <Key caps={["⌘", "↵"]} />, spoken: "Command Return" }, { value: "b", label: <Key caps={["↵"]} />, spoken: "Return" }]
    : [{ value: "a", label: "System" }, { value: "b", label: "Light" }, { value: "c", label: "Dark" }];
  return (
    <div className="grid min-h-dvh place-items-center">
      <p id="name" className="sr-only">Appearance</p>
      <Segmented value={value} onChange={setValue} choices={choices} aria-labelledby="name" aria-describedby="name" />
    </div>
  );
}
/** All choices side by side. The arrows change it. */
export const Words = meta.story({ render: () => <Play /> });
export const Keys = meta.story({ render: () => <Play keys /> });
