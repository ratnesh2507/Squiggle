import { useEffect } from "react";
import { TOOL_SHORTCUTS } from "../constants";
import { useStore } from "../store/useStore";
import { cancelInteraction, isIdle } from "../canvas/pointerHandlers";
import { commitHistory, redo, undo } from "../store/history";
import { startTextEditing } from "../store/textEditing";
import { saveToDisk } from "../export/exportJson";
import { openFromDisk } from "../export/importJson";
import { isModalOpen } from "../store/ui";

function isTyping(target: EventTarget | null) {
  const t = target as HTMLElement | null;
  return (
    !!t &&
    (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)
  );
}

export function useKeyboardShortcuts() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      if (isModalOpen()) return; // dialogs own the keyboard while they're open

      // Space = temporary hand tool
      if (e.code === "Space") {
        e.preventDefault(); // stop page scroll / focused-button activation
        if (!e.repeat) useStore.getState().setSpaceHeld(true);
        return;
      }
      // Undo / redo: Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl/Cmd+Y
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        const key = e.key.toLowerCase();
        if (key === "z") {
          e.preventDefault();
          if (!isIdle()) return; // ignore mid-drag
          if (e.shiftKey) redo();
          else undo();
          return;
        }
        if (key === "y") {
          e.preventDefault();
          if (isIdle()) redo();
          return;
        }
        if (key === "s") {
          e.preventDefault(); // stop the browser's own "Save page" dialog
          if (isIdle()) saveToDisk();
          return;
        }
        if (key === "o") {
          e.preventDefault();
          if (isIdle()) openFromDisk();
          return;
        }
      }

      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        if (!isIdle()) return;
        useStore.getState().deleteSelected();
        commitHistory();
        return;
      }

      if (e.key === "Escape") {
        if (!isIdle()) {
          cancelInteraction();
          return;
        }
        const s = useStore.getState();
        s.setSelected({});
        s.setTool("select");
        return;
      }
      // Enter on a single selected text = edit it
      if (e.key === "Enter" && isIdle()) {
        const s = useStore.getState();
        const ids = Object.keys(s.selectedElementIds);
        if (ids.length === 1) {
          const el = s.elements.find((x) => x.id === ids[0]);
          if (el && el.type === "text" && !el.isDeleted) {
            e.preventDefault();
            startTextEditing(el, false);
          }
        }
        return;
      }

      // Ctrl/Cmd combos (undo, redo, save) are handled elsewhere
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const tool = TOOL_SHORTCUTS[e.key.toLowerCase()];
      if (tool) {
        if (!isIdle()) cancelInteraction();
        useStore.getState().setTool(tool);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") useStore.getState().setSpaceHeld(false);
    };

    // if the window loses focus while Space is down, keyup never arrives
    const onBlur = () => useStore.getState().setSpaceHeld(false);

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);
}
