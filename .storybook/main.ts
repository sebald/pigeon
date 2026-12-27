import { defineMain } from "@storybook/react-vite/node";

export default defineMain({
  framework: "@storybook/react-vite",
  stories: ["../stories/**/*.stories.tsx"],
  // From the whole to its parts. The parts of a question are in the order they have on the screen.
  storySorts: [
    {
      order: [
        "The whole app",
        "The list", ["Whole list", "Update button", "Three lists", "Count", "Empty inbox", "Pigeon"],
        "The question", ["Every kind", "Answered question", "Status line", "Title", "Pictures", "Rows", "Parts", "Extras", "Folded", "Note field", "Answer buttons", "Hints"],
        "Dialogs and toasts", ["Full size", "Confirmation", "Restart", "Settings", "All keys", "All keys while held", "Toasts"],
        "Building blocks", ["Button", "Segmented", "Switch", "Key", "Icons", "Dialog", "Alert dialog", "Collapsible", "Edge", "Grow"],
        "Foundations", ["Palettes", "Colour roles", "Contrast", "Typography", "Shapes", "Motion"],
      ],
    },
  ],
  addons: ["@storybook/addon-a11y"],
  core: { disableTelemetry: true, disableWhatsNewNotifications: true },
});
