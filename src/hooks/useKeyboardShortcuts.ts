import { useEffect } from "react";
import { cancelInteraction, isIdle } from "../canvas/pointerHandlers";
import {
  deleteSelection,
  deselect,
  editSelectedText,
  getSelectedText,
  openCommandPalette,
  redoAction,
  resetZoom,
  selectAll,
  undoAction,
  zoomBy,
  zoomToFit,
} from "../commands/commands";
import { TOOL_SHORTCUTS, ZOOM_STEP } from "../constants";
import { saveToDisk } from "../export/exportJson";
import { exportPng } from "../export/exportPng";
import { openFromDisk } from "../export/importJson";
import { isModalOpen } from "../store/ui";
import { useStore } from "../store/useStore";

// sliders, color pickers and buttons don't take typed text, so shortcuts still work
const NON_TEXT_INPUTS = ["range", "color", "checkbox", "radio", "button"];

function isTyping(target: EventTarget | null) {
  const t = target as HTMLElement | null;
  if (!t) return false;
  if (t.tagName === "TEXTAREA" || t.isContentEditable) return true;
  if (t.tagName === "INPUT") {
    return !NON_TEXT_INPUTS.includes((t as HTMLInputElement).type);
  }
  return false;
}

// A button, link or similar that was reached with the keyboard keeps Space and
// Enter for itself. (:focus-visible excludes buttons that were merely clicked,
// so Space still pans after you pick a tool with the mouse.)
function keyboardFocusedControl(target: EventTarget | null) {
  const t = target as HTMLElement | null;
  if (!t || typeof t.closest !== "function") return false;
  const control = t.closest(
    'button, a[href], summary, select, [role="button"], input[type="button"], input[type="checkbox"], input[type="radio"]',
  );
  if (!control) return false;
  try {
    return control.matches(":focus-visible");
  } catch {
    return false;
  }
}

export function useKeyboardShortcuts() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      if (isModalOpen()) return; // dialogs own the keyboard while they're open

      // Space = temporary hand tool
      if (e.code === "Space") {
        if (keyboardFocusedControl(e.target)) return; // let it press the button
        e.preventDefault(); // stop page scroll
        if (!e.repeat) useStore.getState().setSpaceHeld(true);
        return;
      }

      // Ctrl / Cmd combos
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        const key = e.key.toLowerCase();
        const idle = isIdle();

        if (key === "z") {
          e.preventDefault();
          if (idle) {
            if (e.shiftKey) redoAction();
            else undoAction();
          }
        } else if (key === "y") {
          e.preventDefault();
          if (idle) redoAction();
        } else if (key === "s") {
          e.preventDefault(); // stop the browser's own "Save page" dialog
          if (idle) saveToDisk();
        } else if (key === "o") {
          e.preventDefault();
          if (idle) openFromDisk();
        } else if (key === "e" && e.shiftKey) {
          e.preventDefault();
          if (idle) void exportPng();
        } else if (key === "a") {
          e.preventDefault();
          if (idle) selectAll();
        } else if (key === "k" || key === "/") {
          e.preventDefault();
          if (idle) openCommandPalette();
        } else if (key === "=" || key === "+") {
          e.preventDefault(); // stop browser page zoom
          if (idle) zoomBy(ZOOM_STEP);
        } else if (key === "-") {
          e.preventDefault();
          if (idle) zoomBy(1 / ZOOM_STEP);
        } else if (key === "0") {
          e.preventDefault();
          if (idle) resetZoom();
        }
        return;
      }

      if (e.altKey) return;

      if (e.shiftKey && e.code === "Digit1") {
        e.preventDefault();
        if (isIdle()) zoomToFit();
        return;
      }

      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault(); // Backspace must never navigate back
        if (isIdle()) deleteSelection();
        return;
      }

      if (e.key === "Escape") {
        if (!isIdle()) {
          cancelInteraction();
          return;
        }
        deselect();
        return;
      }

      // Enter on a single selected text = edit it
      if (e.key === "Enter") {
        if (keyboardFocusedControl(e.target)) return;
        if (isIdle() && getSelectedText()) {
          e.preventDefault();
          editSelectedText();
        }
        return;
      }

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
