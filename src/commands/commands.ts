import { cancelInteraction, isIdle } from "../canvas/pointerHandlers";
import { TOOL_SHORTCUTS, ZOOM_STEP } from "../constants";
import { saveToDisk } from "../export/exportJson";
import { exportPng } from "../export/exportPng";
import { openFromDisk } from "../export/importJson";
import { animateCameraTo, cancelCameraAnimation } from "../math/animateCamera";
import { zoomAtPoint } from "../math/coords";
import {
  getCameraCenteredOn,
  getCameraToFit,
  getLastVisibleElement,
} from "../math/viewport";
import { commitHistory, redo, undo, useHistory } from "../store/history";
import { clearCanvas, hasContent } from "../store/scene";
import { startTextEditing } from "../store/textEditing";
import { showToast, useUI } from "../store/ui";
import { useStore } from "../store/useStore";
import type { TextElement, ToolType } from "../types";

// ---------- actions (shared by the keyboard hook and the palette) ----------

export function undoAction() {
  if (isIdle()) undo();
}

export function redoAction() {
  if (isIdle()) redo();
}

export function deleteSelection() {
  useStore.getState().deleteSelected(); // no-op when nothing is selected
  commitHistory();
}

export function deselect() {
  const s = useStore.getState();
  s.setSelected({});
  s.setTool("select");
}

export function selectAll() {
  const s = useStore.getState();
  const ids: Record<string, true> = {};
  for (const el of s.elements) if (!el.isDeleted) ids[el.id] = true;
  s.setSelected(ids);
  s.setTool("select");
}

export function getSelectedText(): TextElement | null {
  const s = useStore.getState();
  const ids = Object.keys(s.selectedElementIds);
  if (ids.length !== 1) return null;
  const el = s.elements.find((x) => x.id === ids[0] && !x.isDeleted);
  return el && el.type === "text" ? el : null;
}

export function editSelectedText() {
  const el = getSelectedText();
  if (el) startTextEditing(el, false);
}

export function zoomBy(factor: number) {
  cancelCameraAnimation();
  const s = useStore.getState();
  s.setCamera(
    zoomAtPoint(
      s,
      window.innerWidth / 2,
      window.innerHeight / 2,
      s.zoom * factor,
    ),
  );
}

export function resetZoom() {
  cancelCameraAnimation();
  const s = useStore.getState();
  s.setCamera(zoomAtPoint(s, window.innerWidth / 2, window.innerHeight / 2, 1));
}

export function zoomToFit() {
  const s = useStore.getState();
  const camera = getCameraToFit(
    s.elements,
    window.innerWidth,
    window.innerHeight,
  );
  if (!camera) {
    showToast("Nothing to fit yet");
    return;
  }
  animateCameraTo(camera);
}

export function scrollToContent() {
  const s = useStore.getState();
  const last = getLastVisibleElement(s.elements);
  if (!last) {
    showToast("Nothing on the board yet");
    return;
  }
  animateCameraTo(
    getCameraCenteredOn(
      last,
      { scrollX: s.scrollX, scrollY: s.scrollY, zoom: s.zoom },
      window.innerWidth,
      window.innerHeight,
    ),
  );
}

export function openShare() {
  if (!hasContent()) {
    showToast("Draw something first, then share it");
    return;
  }
  useUI.getState().setShareOpen(true);
}

export function openCommandPalette() {
  useUI.getState().setPaletteOpen(true);
}

// ---------- the registry the palette displays ----------

export type Command = {
  id: string;
  label: string;
  section: string;
  keys?: string[]; // key caps to display, e.g. ["Ctrl", "Shift", "Z"]
  keywords?: string; // extra search words
  run?: () => void; // no run = information row (shown, not clickable)
  enabled?: () => boolean; // false = shown dimmed, not clickable
};

const TOOL_LABELS: Record<ToolType, string> = {
  select: "Selection tool",
  hand: "Hand tool (pan)",
  rectangle: "Rectangle",
  diamond: "Diamond",
  ellipse: "Ellipse",
  arrow: "Arrow",
  line: "Line",
  freedraw: "Pencil",
  text: "Text",
  eraser: "Eraser",
};

export function getCommands(): Command[] {
  const hasSelection = () =>
    Object.keys(useStore.getState().selectedElementIds).length > 0;

  const tools: Command[] = Object.entries(TOOL_SHORTCUTS).map(
    ([key, tool]) => ({
      id: `tool:${tool}`,
      label: TOOL_LABELS[tool],
      section: "Tools",
      keys: [key.toUpperCase()],
      keywords: "tool draw",
      run: () => {
        if (!isIdle()) cancelInteraction();
        useStore.getState().setTool(tool);
      },
    }),
  );

  return [
    ...tools,

    {
      id: "edit:undo",
      label: "Undo",
      section: "Edit",
      keys: ["Ctrl", "Z"],
      run: undoAction,
      enabled: () => useHistory.getState().past.length > 0,
    },
    {
      id: "edit:redo",
      label: "Redo",
      section: "Edit",
      keys: ["Ctrl", "Shift", "Z"],
      run: redoAction,
      enabled: () => useHistory.getState().future.length > 0,
    },
    {
      id: "edit:delete",
      label: "Delete selection",
      section: "Edit",
      keys: ["Delete"],
      keywords: "remove backspace",
      run: deleteSelection,
      enabled: hasSelection,
    },
    {
      id: "edit:select-all",
      label: "Select all",
      section: "Edit",
      keys: ["Ctrl", "A"],
      run: selectAll,
      enabled: hasContent,
    },
    {
      id: "edit:text",
      label: "Edit selected text",
      section: "Edit",
      keys: ["Enter"],
      run: editSelectedText,
      enabled: () => getSelectedText() !== null,
    },
    {
      id: "edit:deselect",
      label: "Deselect / cancel",
      section: "Edit",
      keys: ["Esc"],
      keywords: "clear selection",
      run: deselect,
    },

    {
      id: "view:zoom-in",
      label: "Zoom in",
      section: "View",
      keys: ["Ctrl", "+"],
      run: () => zoomBy(ZOOM_STEP),
    },
    {
      id: "view:zoom-out",
      label: "Zoom out",
      section: "View",
      keys: ["Ctrl", "-"],
      run: () => zoomBy(1 / ZOOM_STEP),
    },
    {
      id: "view:zoom-reset",
      label: "Reset zoom to 100%",
      section: "View",
      keys: ["Ctrl", "0"],
      run: resetZoom,
    },
    {
      id: "view:zoom-fit",
      label: "Zoom to fit all content",
      section: "View",
      keys: ["Shift", "1"],
      run: zoomToFit,
      enabled: hasContent,
    },
    {
      id: "view:scroll-back",
      label: "Scroll back to content",
      section: "View",
      keywords: "recenter find last",
      run: scrollToContent,
      enabled: hasContent,
    },

    {
      id: "file:open",
      label: "Open file",
      section: "File",
      keys: ["Ctrl", "O"],
      keywords: "load import json",
      run: openFromDisk,
    },
    {
      id: "file:save",
      label: "Save to disk",
      section: "File",
      keys: ["Ctrl", "S"],
      keywords: "download export json",
      run: saveToDisk,
      enabled: hasContent,
    },
    {
      id: "file:export",
      label: "Export as image",
      section: "File",
      keys: ["Ctrl", "Shift", "E"],
      keywords: "png download",
      run: () => void exportPng(),
      enabled: hasContent,
    },
    {
      id: "file:share",
      label: "Share link",
      section: "File",
      keywords: "send url",
      run: openShare,
      enabled: hasContent,
    },
    {
      id: "file:clear",
      label: "Clear canvas",
      section: "File",
      keywords: "reset empty delete everything",
      run: clearCanvas,
      enabled: hasContent,
    },

    {
      id: "info:pan",
      label: "Pan the canvas",
      section: "Mouse and modifiers",
      keys: ["Space", "Drag"],
      keywords: "move scroll hand middle mouse",
    },
    {
      id: "info:zoom",
      label: "Zoom with the wheel",
      section: "Mouse and modifiers",
      keys: ["Ctrl", "Scroll"],
      keywords: "pinch",
    },
    {
      id: "info:constrain",
      label: "Constrain angle or proportions",
      section: "Mouse and modifiers",
      keys: ["Shift", "Drag"],
      keywords: "square circle snap rotate resize",
    },
    {
      id: "info:multi",
      label: "Add to or remove from selection",
      section: "Mouse and modifiers",
      keys: ["Shift", "Click"],
    },
    {
      id: "info:edit-text",
      label: "Edit a text element",
      section: "Mouse and modifiers",
      keys: ["Double-click"],
    },
  ];
}
