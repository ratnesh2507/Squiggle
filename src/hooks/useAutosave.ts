import { useEffect } from "react";
import { getScene } from "../store/scene";
import { saveScene } from "../storage/localStorage";
import { useStore } from "../store/useStore";
import { debounce } from "../utils/debounce";

export function useAutosave() {
  useEffect(() => {
    const save = debounce(() => saveScene(getScene()), 500);

    // only react to the persisted fields, never to drags, hover, selection...
    const unsubscribe = useStore.subscribe((s, prev) => {
      if (
        s.elements !== prev.elements ||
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
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("beforeunload", flush);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      unsubscribe();
      window.removeEventListener("beforeunload", flush);
      document.removeEventListener("visibilitychange", onVisibility);
      save.flush();
    };
  }, []);
}
