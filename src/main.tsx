import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import "@fontsource/caveat/400.css";
import { loadSavedScene } from "./storage/localStorage";
import { applyScene } from "./store/scene";
import App from "./App.tsx";

const saved = loadSavedScene();
if (saved) applyScene(saved);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
