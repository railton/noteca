import { isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { report } from "./stores/workspace";
import { createRoot } from "react-dom/client";
import "./themes/fonts.css";
import "./themes/tokens.css";
import "./themes/base.css";
import { App } from "./App";
createRoot(document.getElementById("root")!).render(<App />);

if (isTauri())
  void listen("noteca-images", ({ payload }) => {
    window.dispatchEvent(new CustomEvent("noteca-images", { detail: payload }));
  }).catch(report);
