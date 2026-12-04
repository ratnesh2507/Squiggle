import { getCameraToFit } from "../math/viewport";
import { readBackup, saveBackup } from "../storage/backup";
import { applyScene, getScene, hasContent } from "../store/scene";
import { showToast, useUI, type LoadSource } from "../store/ui";
import { useStore } from "../store/useStore";
import type { Scene } from "../types";
import { decodeScene } from "./decodeScene";
import { SceneError } from "./validateScene";

// Parsed by hand: URLSearchParams would turn the "+" characters lz-string uses into spaces.
const HASH_RE = /^#data=(.+)$/;

export function clearShareHash() {
  if (HASH_RE.test(window.location.hash)) {
    history.replaceState(
      null,
      "",
      window.location.pathname + window.location.search,
    );
  }
}

const UNDO_WINDOW_MS = 10_000;

// Swap the current board with the one kept before the last load. Calling it
// twice flips back, so the toast's button alternates between "Undo" and "Redo".
function swapWithBackup(label: "Undo" | "Redo") {
  const backup = readBackup();
  if (!backup) {
    showToast("Nothing to restore");
    return;
  }
  const current = hasContent() ? getScene() : null;
  applyScene(backup);
  if (current) saveBackup(current);
  showToast(
    label === "Undo" ? "Previous board restored" : "Loaded board restored",
    UNDO_WINDOW_MS,
    current
      ? {
          label: label === "Undo" ? "Redo load" : "Undo load",
          run: () => swapWithBackup(label === "Undo" ? "Redo" : "Undo"),
        }
      : undefined,
  );
}

// Replace the whole board. Also the path taken when the visitor's board is empty.
export function loadScene(scene: Scene, source: LoadSource) {
  const hadContent = hasContent();
  if (hadContent) saveBackup(getScene()); // so "Replace my content" can be undone
  applyScene(scene);
  if (source === "link") {
    // the sender's pan/zoom means nothing on this screen, so fit the board in view
    const camera = getCameraToFit(
      scene.elements,
      window.innerWidth,
      window.innerHeight,
    );
    if (camera) useStore.getState().setCamera(camera);
  }
  clearShareHash();
  showToast(
    source === "link" ? "Board loaded from link" : "File opened",
    hadContent ? UNDO_WINDOW_MS : undefined,
    hadContent
      ? { label: "Undo load", run: () => swapWithBackup("Undo") }
      : undefined,
  );
}

// Ask first when there's something to lose, otherwise load straight away.
export function requestLoad(scene: Scene, source: LoadSource) {
  if (!hasContent()) {
    loadScene(scene, source);
    return;
  }
  useUI.getState().setIncoming({ scene, source });
}

// Called on startup and whenever the hash changes.
export function handleSharedLink() {
  const match = HASH_RE.exec(window.location.hash);
  if (!match) return;
  try {
    requestLoad(decodeScene(match[1]), "link");
  } catch (e) {
    useUI
      .getState()
      .setLinkError(
        e instanceof SceneError ? e.message : "This link couldn't be opened.",
      );
  }
}
