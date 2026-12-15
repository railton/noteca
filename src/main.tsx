import { createRoot } from "react-dom/client";
import "./themes/tokens.css";
import "./themes/base.css";
import { App } from "./App";
createRoot(document.getElementById("root")!).render(<App />);
