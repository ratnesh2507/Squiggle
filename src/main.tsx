import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import "@fontsource/caveat/400.css";
import { loadSavedScene } from "./storage/localStorage";
import { applyScene } from "./store/scene";
import { handleSharedLink } from "./share/sharedLink";
import App from "./App.tsx";
import { ErrorBoundary } from "./components/ErrorBoundary";

const saved = loadSavedScene();
if (saved) applyScene(saved);

handleSharedLink(); // after the saved board loads, so "is the board empty?" is accurate
window.addEventListener("hashchange", handleSharedLink);
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
