import preview from "../../.storybook/preview";
import { Empty } from "../../src/components/Empty";
import { Alone } from "../Playground";

const meta = preview.meta({ title: "App/Empty inbox", component: Empty });

export const Default = meta.story({ render: () => <Alone scene="empty"><div className="flex h-dvh flex-col"><Empty /></div></Alone> });
