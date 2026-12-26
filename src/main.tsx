import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { connect } from "./bridge";
import { createPigeon } from "./pigeon";
import "./app.css";

const dark = matchMedia("(prefers-color-scheme: dark)");
const followMac = () => document.documentElement.classList.toggle("dark", dark.matches);
dark.addEventListener("change", followMac);
followMac();

const bridge = await connect();
const pigeon = createPigeon(bridge, await bridge.settings());

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App pigeon={pigeon} picture={bridge.picture} />
  </StrictMode>,
);
