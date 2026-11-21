import { newShapeElement } from "../elements/newElement";
import { normalizeShape } from "../elements/mutateElement";
import { screenToWorld } from "../math/coords";
import { useStore } from "../store/useStore";
import type { ShapeElement, ToolType } from "../types";

// Interaction state lives here, NOT in the store: it changes on every
// pointer move and nothing in React needs to re-render because of it.
type Interaction =
  | { mode: "idle" }
  | { mode: "drawing"; startX: number; startY: number };

let interaction: Interaction = { mode: "idle" };

const DRAWABLE: ToolType[] = ["rectangle", "diamond", "ellipse"];

const MIN_SIZE = 3; // world units; smaller than this counts as an accidental click

export function onPointerDown(e: PointerEvent, canvas: HTMLElement) {
  if (e.button !== 0) return; // left button only for now

  const s = useStore.getState();
  const [wx, wy] = screenToWorld(e.clientX, e.clientY, s);

  if (DRAWABLE.includes(s.activeTool)) {
    const el = newShapeElement(s.activeTool as ShapeElement["type"], wx, wy);
    s.setDraggingElement(el);
    interaction = { mode: "drawing", startX: wx, startY: wy };
    canvas.setPointerCapture(e.pointerId);
  }
}

export function onPointerMove(e: PointerEvent) {
  if (interaction.mode !== "drawing") return;

  // safety net: if no button is held, the drag is already over
  if (e.buttons === 0) {
    onPointerCancel();
    return;
  }

  const s = useStore.getState();
  const dragging = s.draggingElement;
  if (!dragging) return;

  const [wx, wy] = screenToWorld(e.clientX, e.clientY, s);
  let width = wx - interaction.startX;
  let height = wy - interaction.startY;

  // Shift = perfect square / circle
  if (e.shiftKey) {
    const size = Math.max(Math.abs(width), Math.abs(height));
    width = Math.sign(width || 1) * size;
    height = Math.sign(height || 1) * size;
  }

  s.setDraggingElement({ ...dragging, width, height });
}

export function onPointerUp(e: PointerEvent, canvas: HTMLElement) {
  if (interaction.mode !== "drawing") return;

  const s = useStore.getState();
  const dragging = s.draggingElement;
  interaction = { mode: "idle" };
  s.setDraggingElement(null);

  // release capture first, before any early return below
  if (canvas.hasPointerCapture(e.pointerId)) {
    canvas.releasePointerCapture(e.pointerId);
  }

  if (!dragging) return;

  const el = normalizeShape(dragging as ShapeElement);
  if (el.width < MIN_SIZE && el.height < MIN_SIZE) return; // discard stray click

  s.addElement(el);
}

export function onPointerCancel() {
  interaction = { mode: "idle" };
  useStore.getState().setDraggingElement(null);
}
