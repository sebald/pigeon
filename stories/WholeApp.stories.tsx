import preview from "../.storybook/preview";
import { Whole } from "./Playground";

const meta = preview.meta({
  title: "The whole app",
  component: Whole,
  argTypes: { scene: { control: "select", options: ["inbox", "wide", "pull-request", "thread", "updated", "not-picked-up", "answered", "empty", "many", "kinds"] }, actions: { table: { disable: true } } },
});

export const Inbox = meta.story({ args: { scene: "inbox" } });
/** One question of every kind. */
export const AllKinds = meta.story({ args: { scene: "kinds" } });
export const WidePictures = meta.story({ args: { scene: "wide" } });
export const PullRequest = meta.story({ args: { scene: "pull-request" } });
export const ManyQuestions = meta.story({ args: { scene: "many" } });
export const Empty = meta.story({ args: { scene: "empty" } });
export const Settings = meta.story({
  args: { scene: "inbox", actions: ({ hooks }) => <button type="button" className="rounded-[8px] border border-dashed px-3 py-1.5 text-small font-semibold" onClick={hooks.openSettings}>Open the settings</button> },
});
