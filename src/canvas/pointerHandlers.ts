import { WHEEL_ZOOM_SENSITIVITY } from "../constants";
import { newShapeElement } from "../elements/newElement";
import { normalizeShape } from "../elements/mutateElement";
import { screenToWorld, zoomAtPoint } from "../math/coords";
import { useStore } from "../store/useStore";
import type { ShapeElement, ToolType } from "../types";

// Interaction state lives here, NOT in the store: it changes on every
// pointer move and nothing in React needs to re-render because of it.
type Interaction =
  | { mode: "idle" }
  | { mode: "drawing"; startX: number; startY: number }
  | {
      mode: "panning";
      startClientX: number;
      startClientY: number;
      startScrollX: number;
      startScrollY: number;
    };

let interaction: Interaction = { mode: "idle" };

const DRAWABLE: ToolType[] = ["rectangle", "diamond", "ellipse"];

const MIN_SIZE = 3; // world units; smaller than this counts as an accidental click

export function onPointerDown(e: PointerEvent, canvas: HTMLElement) {
  // 0 = left, 1 = middle
  if (e.button !== 0 && e.button !== 1) return;

  const s = useStore.getState();

  // Pan: middle mouse, hand tool, or Space held
  const wantsPan = e.button === 1 || s.activeTool === "hand" || s.isSpaceHeld;

  if (wantsPan) {
    interaction = {
      mode: "panning",
      startClientX: e.clientX,
      startClientY: e.clientY,
      startScrollX: s.scrollX,
      startScrollY: s.scrollY,
    };
    s.setPanning(true);
    canvas.setPointerCapture(e.pointerId);
    return;
  }

  if (e.button !== 0) return;

  const [wx, wy] = screenToWorld(e.clientX, e.clientY, s);

  if (DRAWABLE.includes(s.activeTool)) {
    const el = newShapeElement(s.activeTool as ShapeElement["type"], wx, wy);
    s.setDraggingElement(el);
    interaction = { mode: "drawing", startX: wx, startY: wy };
    canvas.setPointerCapture(e.pointerId);
  }
}

export function onPointerMove(e: PointerEvent) {
  const current = interaction;
  if (current.mode === "idle") return;

  // safety net: if no button is held, the drag is already over
  if (e.buttons === 0) {
    onPointerCancel();
    return;
  }

  const s = useStore.getState();

  if (current.mode === "panning") {
    // pan is done in screen pixels, so no zoom division here
    s.setCamera({
      zoom: s.zoom,
      scrollX: current.startScrollX + (e.clientX - current.startClientX),
      scrollY: current.startScrollY + (e.clientY - current.startClientY),
    });
    return;
  }

  // drawing
  const dragging = s.draggingElement;
  if (!dragging) return;

  const [wx, wy] = screenToWorld(e.clientX, e.clientY, s);
  let width = wx - current.startX;
  let height = wy - current.startY;

  // Shift = perfect square / circle
  if (e.shiftKey) {
    const size = Math.max(Math.abs(width), Math.abs(height));
    width = Math.sign(width || 1) * size;
    height = Math.sign(height || 1) * size;
  }

  s.setDraggingElement({ ...dragging, width, height });
}

export function onPointerUp(e: PointerEvent, canvas: HTMLElement) {
  const current = interaction;
  if (current.mode === "idle") return;

  const s = useStore.getState();
  interaction = { mode: "idle" };

  if (canvas.hasPointerCapture(e.pointerId)) {
    canvas.releasePointerCapture(e.pointerId);
  }

  if (current.mode === "panning") {
    s.setPanning(false);
    return;
  }

  // drawing
  const dragging = s.draggingElement;
  s.setDraggingElement(null);
  if (!dragging) return;

  const el = normalizeShape(dragging as ShapeElement);
  if (el.width < MIN_SIZE && el.height < MIN_SIZE) return; // discard stray click

  s.addElement(el);
}

export function onPointerCancel() {
  interaction = { mode: "idle" };
  const s = useStore.getState();
  s.setDraggingElement(null);
  s.setPanning(false);
}

// Must be attached with { passive: false } so preventDefault works.
// Ctrl/Cmd + wheel (and trackpad pinch, which browsers send as ctrl+wheel) = zoom.
// Plain wheel / two-finger scroll = pan.
export function onWheel(e: WheelEvent) {
  e.preventDefault();

  const s = useStore.getState();

  // Firefox edgecase - can report deltas in lines instead of pixels
  const unit = e.deltaMode === 1 ? 16 : 1;
  const dx = e.deltaX * unit;
  const dy = e.deltaY * unit;

  if (e.ctrlKey || e.metaKey) {
    const factor = Math.exp(-dy * WHEEL_ZOOM_SENSITIVITY);
    s.setCamera(zoomAtPoint(s, e.clientX, e.clientY, s.zoom * factor));
    return;
  }

  // Shift + wheel = horizontal scroll (when the device didn't already do it)
  const horizontal = e.shiftKey && dx === 0;
  s.setCamera({
    zoom: s.zoom,
    scrollX: s.scrollX - (horizontal ? dy : dx),
    scrollY: s.scrollY - (horizontal ? 0 : dy),
  });
}
