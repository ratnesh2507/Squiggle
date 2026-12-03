import { SCENE_VERSION } from "../constants";
import { cancelCameraAnimation } from "../math/animateCamera";
import type { Scene } from "../types";
import { commitHistory, resetHistory } from "./history";
import { useStore } from "./useStore";

// What gets saved, exported and shared: only live elements plus the camera.
export function getScene(): Scene {
  const s = useStore.getState();
  return {
    version: SCENE_VERSION,
    elements: s.elements.filter((el) => !el.isDeleted),
    appState: {
      scrollX: s.scrollX,
      scrollY: s.scrollY,
      zoom: s.zoom,
      viewBackgroundColor: s.viewBackgroundColor,
    },
  };
}

export function hasContent(): boolean {
  return useStore.getState().elements.some((el) => !el.isDeleted);
}

// Replace the whole board with a validated scene.
export function applyScene(scene: Scene) {
  cancelCameraAnimation();
  useStore.setState({
    elements: scene.elements,
    scrollX: scene.appState.scrollX,
    scrollY: scene.appState.scrollY,
    zoom: scene.appState.zoom,
    viewBackgroundColor: scene.appState.viewBackgroundColor,
    selectedElementIds: {},
    draggingElement: null,
    erasingIds: {},
    editingText: null,
  });
  resetHistory(scene.elements);
}

// Soft-deletes everything. Undoable.
export function clearCanvas() {
  const s = useStore.getState();
  const ids: Record<string, true> = {};
  for (const el of s.elements) if (!el.isDeleted) ids[el.id] = true;
  if (Object.keys(ids).length === 0) return;
  s.deleteByIds(ids);
  commitHistory();
}
