import { SCENE_VERSION } from "../constants";
import { cancelCameraAnimation } from "./animateCamera";
import { measureText } from "../elements/text";
import type { Scene, SketchElement } from "../types";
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

// Like getScene, but also includes text that is still being typed (it only
// becomes an element when the editor closes), so autosave can't lose it.
export function getSceneForSave(): Scene {
  const scene = getScene();
  const editing = useStore.getState().editingText;
  if (!editing || editing.text.trim() === "") return scene;

  const text = editing.text.trimEnd();
  const el: SketchElement = {
    ...editing.element,
    text,
    ...measureText(text, editing.element.fontSize, editing.element.fontFamily),
  };
  const elements = editing.isNew
    ? [...scene.elements, el]
    : scene.elements.map((e) => (e.id === el.id ? el : e));
  return { ...scene, elements };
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
