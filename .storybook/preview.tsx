import a11y from "@storybook/addon-a11y";
import { definePreview } from "@storybook/react-vite";
import { clock } from "../src/spring";
import "../src/app.css";

const system = matchMedia("(prefers-color-scheme: dark)");

/** What the browser moves by itself. The springs have their own clock. */
function slowDown() {
  for (const animation of document.getAnimations()) if (animation.playbackRate !== clock.speed) animation.playbackRate = clock.speed;
  requestAnimationFrame(slowDown);
}
slowDown();

export default definePreview({
  addons: [a11y()],
  parameters: {
    layout: "fullscreen",
    options: { storySort: { order: ["The whole app", "Motion", "App", "Question", "Small parts", "Basics"] } },
    controls: { expanded: true },
  },
  globalTypes: {
    theme: {
      description: "Light or dark",
      toolbar: { title: "Theme", icon: "circlehollow", items: ["system", "light", "dark"], dynamicTitle: true },
    },
    speed: {
      description: "How fast everything moves",
      toolbar: {
        title: "Speed",
        icon: "timer",
        items: [
          { value: "1", title: "Normal speed" },
          { value: "0.5", title: "Half speed" },
          { value: "0.25", title: "Quarter speed" },
          { value: "0.1", title: "A tenth" },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: "system", speed: "1" },
  decorators: [
    (Story, { globals }) => {
      clock.speed = Number(globals.speed);
      document.documentElement.classList.toggle("dark", globals.theme === "system" ? system.matches : globals.theme === "dark");
      return (
        <div className="min-h-dvh bg-background">
          <Story />
        </div>
      );
    },
  ],
});
