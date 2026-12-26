import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { connect } from "./bridge";
import { createStage } from "./departure";
import { createPigeon } from "./pigeon";
import "./app.css";

const dark = matchMedia("(prefers-color-scheme: dark)");
const bridge = await connect();
const pigeon = createPigeon(bridge, await bridge.settings(), createStage());

function applyTheme() {
  const { theme } = pigeon.get().settings;
  document.documentElement.classList.toggle("dark", theme === "system" ? dark.matches : theme === "dark");
}
dark.addEventListener("change", applyTheme);
pigeon.subscribe(applyTheme);
applyTheme();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App pigeon={pigeon} picture={bridge.picture} onSwipe={bridge.onSwipe} />
  </StrictMode>,
);
