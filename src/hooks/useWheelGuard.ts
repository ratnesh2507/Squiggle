import { useEffect } from "react";

// Ctrl/Cmd + wheel (and trackpad pinch) zooms the whole browser page unless the
// event is cancelled. The canvas cancels it for itself; this covers everywhere
// else (the style panel, the toolbar, ...) so the page never zooms by accident.
export function useWheelGuard() {
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) e.preventDefault();
    };
    window.addEventListener("wheel", onWheel, { passive: false });
    return () => window.removeEventListener("wheel", onWheel);
  }, []);
}
