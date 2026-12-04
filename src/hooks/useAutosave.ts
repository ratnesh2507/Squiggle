import { useEffect } from "react";
import { isIdle } from "../canvas/pointerHandlers";
import { resetHistory } from "../store/history";
import { getSceneForSave } from "../store/scene";
import { saveScene, takeSceneFromOtherTab } from "../storage/localStorage";
import { showToast } from "../store/ui";
import { useStore } from "../store/useStore";
import { debounce } from "../utils/debounce";

export function useAutosave() {
  useEffect(() => {
    // getSceneForSave also covers text that is still being typed
    const save = debounce(() => saveScene(getSceneForSave()), 500);

    // only react to the persisted fields, never to drags, hover, selection...
    const unsubscribe = useStore.subscribe((s, prev) => {
      if (
        s.elements !== prev.elements ||
        s.editingText?.text !== prev.editingText?.text ||
        s.scrollX !== prev.scrollX ||
        s.scrollY !== prev.scrollY ||
        s.zoom !== prev.zoom ||
        s.viewBackgroundColor !== prev.viewBackgroundColor
      ) {
        save();
      }
    });

    // don't lose the last half second when the tab closes or hides
    const flush = () => save.flush();

    // Another tab may have saved while this one was in the background.
    // Adopt its drawing (but keep this tab's own pan and zoom) instead of
    // overwriting it with stale content on our next save.
    const syncFromOtherTab = () => {
      const s = useStore.getState();
      if (!isIdle() || s.editingText) return;
      save.flush(); // our own pending edits are saved first, not discarded
      const scene = takeSceneFromOtherTab();
      if (!scene) return;
      useStore.setState({
        elements: scene.elements,
        viewBackgroundColor: scene.appState.viewBackgroundColor,
        selectedElementIds: {},
        erasingIds: {},
      });
      resetHistory(scene.elements);
      showToast("Board updated from another tab");
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
      else syncFromOtherTab();
    };
    window.addEventListener("beforeunload", flush);
    window.addEventListener("focus", syncFromOtherTab);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      unsubscribe();
      window.removeEventListener("beforeunload", flush);
      window.removeEventListener("focus", syncFromOtherTab);
      document.removeEventListener("visibilitychange", onVisibility);
      save.flush();
    };
  }, []);
}
