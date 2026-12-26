import { addons } from "storybook/manager-api";

// Storybook's own keys (A, S, D, F ...) would take the letters that answer a question.
addons.setConfig({ enableShortcuts: false, showPanel: false });
