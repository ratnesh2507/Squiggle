import { useEffect } from "react";
import { TOOL_SHORTCUTS } from "../constants";
import { useStore } from "../store/useStore";

export function useKeyboardShortcuts() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // don't hijack typing in inputs or the future text editor
      const t = e.target as HTMLElement;
      if (
        t.tagName === "INPUT" ||
        t.tagName === "TEXTAREA" ||
        t.isContentEditable
      )
        return;

      // Ctrl/Cmd combos (undo, redo, save) are handled elsewhere
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const tool = TOOL_SHORTCUTS[e.key.toLowerCase()];
      if (tool) {
        useStore.getState().setTool(tool);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
