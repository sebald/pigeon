import preview from "../../.storybook/preview";
import { Sidebar } from "../../src/components/Sidebar";
import { Alone } from "../Playground";
import type { Scene } from "../../src/demo";

const meta = preview.meta({ title: "App/List", component: Sidebar });

const list = (scene: Scene) => meta.story({ render: () => <Alone scene={scene}><div className="h-dvh w-(--list-width) *:h-full"><Sidebar /></div></Alone> });
/** Hold ⌘ to see the numbers. */
export const Default = list("inbox");
/** An icon for each kind of question. */
export const Kinds = list("kinds");
export const Many = list("many");
export const Empty = list("empty");
