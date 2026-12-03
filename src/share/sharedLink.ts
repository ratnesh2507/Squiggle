import { getCameraToFit } from "../math/viewport";
import { applyScene, hasContent } from "../store/scene";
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

// Replace the whole board. Also the path taken when the visitor's board is empty.
export function loadScene(scene: Scene, source: LoadSource) {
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
  showToast(source === "link" ? "Board loaded from link" : "File opened");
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
