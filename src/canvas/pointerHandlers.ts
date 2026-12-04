import {
  FREEDRAW_MIN_POINT_DISTANCE,
  HIT_THRESHOLD,
  WHEEL_ZOOM_SENSITIVITY,
  DEFAULT_FONT_SIZE,
  ROTATION_STEP,
  TEXT_LINE_HEIGHT,
} from "../constants";
import {
  newFreeDrawElement,
  newLinearElement,
  newShapeElement,
  newTextElement,
} from "../elements/newElement";
import { decimatePoints } from "../elements/freedraw";
import {
  finalizeFreeDraw,
  normalizeShape,
  setLinearEnd,
} from "../elements/mutateElement";
import { cancelCameraAnimation } from "../store/animateCamera";
import { screenToWorld, zoomAtPoint } from "../math/coords";
import { pinchCamera } from "../math/gesture";
import { getElementAtPosition, hitTestElement } from "../math/hitTest";
import { commitHistory } from "../store/history";
import { useStore } from "../store/useStore";
import { commitTextEditing, startTextEditing } from "../store/textEditing";
import {
  getElementBounds,
  getElementCenter,
  rotatePoint,
} from "../math/geometry";
import {
  cursorForHandle,
  getHandleAt,
  type HandleId,
  type ResizeHandle,
} from "../math/handles";
import {
  getRotatedAngle,
  moveLinearPoint,
  resizeElement,
} from "../elements/transform";
import type {
  Camera,
  LinearElement,
  ShapeElement,
  SketchElement,
  ToolType,
  Point,
} from "../types";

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
    }
  | {
      mode: "moving";
      startX: number; // world coords of the pointer-down
      startY: number;
      origins: Record<string, { x: number; y: number }>; // positions at start
      moved: boolean;
      clickedId: string;
      clickedWasSelected: boolean;
    }
  | {
      mode: "erasing";
      lastX: number; // last pointer position in world coords, for sweeping
      lastY: number;
      ids: Record<string, true>;
    }
  | {
      mode: "resizing";
      startEl: SketchElement;
      // what is actually resized while dragging: a lighter copy of long pencil
      // strokes (same bounds), so every frame stays cheap. Same as startEl otherwise.
      previewEl: SketchElement;
      handle: ResizeHandle;
      grabOffset: Point;
      last: { pointer: Point; shift: boolean } | null;
      moved: boolean;
    }
  | {
      mode: "gesture"; // two fingers: pinch to zoom and pan
      ids: [number, number];
      start: Camera;
      a0: Point;
      b0: Point;
    }
  | {
      mode: "rotating";
      startEl: SketchElement;
      center: Point;
      startPointer: Point;
      moved: boolean;
    }
  | {
      mode: "editingPoint";
      startEl: LinearElement;
      index: 0 | 1;
      moved: boolean;
    };

let interaction: Interaction = { mode: "idle" };

// Fingers currently on the screen (touch only), in screen pixels.
const touches = new Map<number, Point>();
const PREVIEW_MAX_POINTS = 300; // long pencil strokes are resized as this many points

export function isIdle() {
  return interaction.mode === "idle";
}

const SHAPE_TOOLS: ToolType[] = ["rectangle", "diamond", "ellipse"];
const LINEAR_TOOLS: ToolType[] = ["line", "arrow"];
const MIN_SIZE = 3; // world units; smaller than this counts as an accidental click
const DRAG_THRESHOLD_PX = 3; // screen pixels before a click becomes a move

function getSingleSelected(): SketchElement | null {
  const s = useStore.getState();
  const ids = Object.keys(s.selectedElementIds);
  if (ids.length !== 1) return null;
  return s.elements.find((el) => el.id === ids[0] && !el.isDeleted) ?? null;
}

function replaceElement(next: SketchElement) {
  const s = useStore.getState();
  s.setElements(s.elements.map((el) => (el.id === next.id ? next : el)));
}

function beginHandleDrag(
  el: SketchElement,
  handle: HandleId,
  p: Point,
  canvas: HTMLElement,
  e: PointerEvent,
) {
  if (handle === "rotate") {
    interaction = {
      mode: "rotating",
      startEl: el,
      center: getElementCenter(el),
      startPointer: p,
      moved: false,
    };
    canvas.style.cursor = "grabbing";
  } else if (handle === "start" || handle === "end") {
    interaction = {
      mode: "editingPoint",
      startEl: el as LinearElement,
      index: handle === "start" ? 0 : 1,
      moved: false,
    };
    canvas.style.cursor = "crosshair";
  } else {
    const b = getElementBounds(el);
    const q =
      el.angle === 0 ? p : rotatePoint(p, getElementCenter(el), -el.angle);
    // where the handle's true edge is, versus where the pointer grabbed it (the padding)
    const ideal: Point = [
      handle.includes("w") ? b.minX : handle.includes("e") ? b.maxX : q[0],
      handle.includes("n") ? b.minY : handle.includes("s") ? b.maxY : q[1],
    ];
    interaction = {
      mode: "resizing",
      startEl: el,
      previewEl:
        el.type === "freedraw" && el.points.length > PREVIEW_MAX_POINTS
          ? { ...el, points: decimatePoints(el.points, PREVIEW_MAX_POINTS) }
          : el,
      handle,
      grabOffset: [q[0] - ideal[0], q[1] - ideal[1]],
      last: null,
      moved: false,
    };
    canvas.style.cursor = cursorForHandle(handle, el.angle);
  }
  canvas.setPointerCapture(e.pointerId);
}

// Hover feedback with the select tool: resize/rotate cursors on handles, "move" on elements.
// Set directly on the canvas (not via React) so hovering never re-renders anything.
function updateHoverCursor(e: PointerEvent, canvas: HTMLElement) {
  const s = useStore.getState();
  if (s.activeTool !== "select" || s.isSpaceHeld) {
    if (canvas.style.cursor) canvas.style.cursor = "";
    return;
  }
  const [wx, wy] = screenToWorld(e.clientX, e.clientY, s);

  let next = "";
  const sel = getSingleSelected();
  const handle = sel ? getHandleAt(sel, [wx, wy], s.zoom) : null;
  if (sel && handle) {
    next = cursorForHandle(handle, sel.angle);
  } else if (getElementAtPosition(s.elements, [wx, wy], s.zoom)) {
    next = "move";
  }
  if (canvas.style.cursor !== next) canvas.style.cursor = next;
}

// Add every element under `point` to `ids`. Returns true if anything new was added.
function collectErasable(
  ids: Record<string, true>,
  point: Point,
  zoom: number,
): boolean {
  let changed = false;
  for (const el of useStore.getState().elements) {
    if (ids[el.id] || el.isDeleted) continue;
    if (hitTestElement(el, point, zoom)) {
      ids[el.id] = true;
      changed = true;
    }
  }
  return changed;
}

// Two fingers down: drop whatever the first one started and switch to pinch/pan.
function beginGesture() {
  const [first, second] = [...touches.entries()];
  cancelInteraction();
  const s = useStore.getState();
  interaction = {
    mode: "gesture",
    ids: [first[0], second[0]],
    start: { scrollX: s.scrollX, scrollY: s.scrollY, zoom: s.zoom },
    a0: first[1],
    b0: second[1],
  };
}

export function onPointerDown(e: PointerEvent, canvas: HTMLElement) {
  cancelCameraAnimation(); // user input always wins over a running glide

  if (e.pointerType === "touch") {
    if (e.isPrimary) touches.clear(); // forget fingers whose "up" we never saw
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.size > 2) return; // a third finger does nothing
    if (touches.size === 2) {
      beginGesture();
      return;
    }
  }
  // a click while a text editor is open only commits it
  if (useStore.getState().editingText) {
    commitTextEditing();
    return;
  }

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
    canvas.style.cursor = ""; // let the grabbing class take over
    canvas.setPointerCapture(e.pointerId);
    return;
  }

  if (e.button !== 0) return;

  const [wx, wy] = screenToWorld(e.clientX, e.clientY, s);

  // ---- drawing (shapes, lines, arrows) ----
  const style = s.currentStyle;
  const tool = s.activeTool;
  if (
    SHAPE_TOOLS.includes(tool) ||
    LINEAR_TOOLS.includes(tool) ||
    tool === "freedraw"
  ) {
    const el: SketchElement =
      tool === "freedraw"
        ? newFreeDrawElement(wx, wy, style)
        : LINEAR_TOOLS.includes(tool)
          ? newLinearElement(tool as LinearElement["type"], wx, wy, style)
          : newShapeElement(tool as ShapeElement["type"], wx, wy, style);

    s.setSelected({});
    s.setDraggingElement(el);
    interaction = { mode: "drawing", startX: wx, startY: wy };
    canvas.setPointerCapture(e.pointerId);
    return;
  }

  // ---- eraser ----
  if (s.activeTool === "eraser") {
    const ids: Record<string, true> = {};
    s.setSelected({});
    collectErasable(ids, [wx, wy], s.zoom);
    interaction = { mode: "erasing", lastX: wx, lastY: wy, ids };
    s.setErasingIds({ ...ids });
    canvas.setPointerCapture(e.pointerId);
    return;
  }

  // ---- text ----
  if (s.activeTool === "text") {
    const hit = getElementAtPosition(s.elements, [wx, wy], s.zoom);
    if (hit && hit.type === "text") {
      startTextEditing(hit, false); // clicking existing text edits it
    } else {
      // center the first line vertically on the click
      const y = wy - (DEFAULT_FONT_SIZE * TEXT_LINE_HEIGHT) / 2;
      startTextEditing(newTextElement(wx, y, s.currentStyle), true);
    }
    return;
  }

  // ---- select / move ----
  if (s.activeTool === "select") {
    const sel = getSingleSelected();
    if (sel) {
      const handle = getHandleAt(sel, [wx, wy], s.zoom);
      if (handle) {
        beginHandleDrag(sel, handle, [wx, wy], canvas, e);
        return;
      }
    }
    const hit = getElementAtPosition(s.elements, [wx, wy], s.zoom);

    if (!hit) {
      if (!e.shiftKey) s.setSelected({});
      return;
    }

    const alreadySelected = !!s.selectedElementIds[hit.id];

    if (e.shiftKey) {
      if (alreadySelected) {
        // shift+click on a selected shape removes it from the selection
        const rest = { ...s.selectedElementIds };
        delete rest[hit.id];
        s.setSelected(rest);
        return;
      }
      s.setSelected({ ...s.selectedElementIds, [hit.id]: true });
    } else if (!alreadySelected) {
      s.setSelected({ [hit.id]: true });
    }

    // remember where every selected element started
    const ids = useStore.getState().selectedElementIds;
    const origins: Record<string, { x: number; y: number }> = {};
    for (const el of s.elements) {
      if (ids[el.id]) origins[el.id] = { x: el.x, y: el.y };
    }

    interaction = {
      mode: "moving",
      startX: wx,
      startY: wy,
      origins,
      moved: false,
      clickedId: hit.id,
      clickedWasSelected: alreadySelected && !e.shiftKey,
    };
    canvas.setPointerCapture(e.pointerId);
  }
}

export function onPointerMove(e: PointerEvent, canvas: HTMLElement) {
  if (e.pointerType === "touch" && touches.has(e.pointerId)) {
    touches.set(e.pointerId, [e.clientX, e.clientY]);
  }

  const current = interaction;

  if (current.mode === "gesture") {
    const a = touches.get(current.ids[0]);
    const b = touches.get(current.ids[1]);
    if (a && b) {
      useStore
        .getState()
        .setCamera(pinchCamera(current.start, current.a0, current.b0, a, b));
    }
    return;
  }

  if (current.mode === "idle") {
    updateHoverCursor(e, canvas);
    return;
  }

  // safety net: if no button is held, the drag is already over
  if (e.buttons === 0) {
    cancelInteraction();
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

  const [wx, wy] = screenToWorld(e.clientX, e.clientY, s);

  if (current.mode === "resizing") {
    current.last = { pointer: [wx, wy], shift: e.shiftKey };
    replaceElement(
      resizeElement(
        current.previewEl,
        current.handle,
        [wx, wy],
        current.grabOffset,
        e.shiftKey,
      ),
    );
    current.moved = true;
    return;
  }

  if (current.mode === "rotating") {
    const angle = getRotatedAngle(
      current.startEl.angle,
      current.center,
      current.startPointer,
      [wx, wy],
      e.shiftKey,
    );
    replaceElement({ ...current.startEl, angle });
    current.moved = true;
    return;
  }

  if (current.mode === "editingPoint") {
    const next = moveLinearPoint(
      current.startEl,
      current.index,
      [wx, wy],
      e.shiftKey,
    );
    if (next) {
      replaceElement(next);
      current.moved = true;
    }
    return;
  }

  if (current.mode === "moving") {
    const dx = wx - current.startX;
    const dy = wy - current.startY;

    // dead zone so a plain click doesn't nudge the shape
    if (!current.moved && Math.hypot(dx, dy) * s.zoom < DRAG_THRESHOLD_PX)
      return;
    current.moved = true;

    s.setElements(
      s.elements.map((el) => {
        const o = current.origins[el.id];
        return o ? { ...el, x: o.x + dx, y: o.y + dy } : el;
      }),
    );
    return;
  }
  if (current.mode === "erasing") {
    // test points along the whole segment so fast drags don't skip elements
    const step = HIT_THRESHOLD / s.zoom;
    const dist = Math.hypot(wx - current.lastX, wy - current.lastY);
    const n = Math.max(1, Math.ceil(dist / step));
    let changed = false;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const p: Point = [
        current.lastX + (wx - current.lastX) * t,
        current.lastY + (wy - current.lastY) * t,
      ];
      if (collectErasable(current.ids, p, s.zoom)) changed = true;
    }
    current.lastX = wx;
    current.lastY = wy;
    if (changed) s.setErasingIds({ ...current.ids });
    return;
  }

  // ---- drawing ----
  const dragging = s.draggingElement;
  if (!dragging) return;
  // pencil: append a point, skipping ones too close to the last
  if (dragging.type === "freedraw") {
    // the browser batches pointer moves between frames; the coalesced events
    // are the individual samples, which makes fast strokes much smoother
    const samples = e.getCoalescedEvents?.() ?? [];
    const events = samples.length > 0 ? samples : [e];

    let points = dragging.points;
    let last = points[points.length - 1];
    let added = false;
    for (const ev of events) {
      const [sx, sy] = screenToWorld(ev.clientX, ev.clientY, s);
      const px = sx - dragging.x;
      const py = sy - dragging.y;
      if (
        Math.hypot(px - last[0], py - last[1]) <
        FREEDRAW_MIN_POINT_DISTANCE / s.zoom
      ) {
        continue;
      }
      if (!added) points = [...points];
      added = true;
      last = [px, py];
      points.push(last);
    }
    if (added) s.setDraggingElement({ ...dragging, points });
    return;
  }

  let dx = wx - current.startX;
  let dy = wy - current.startY;

  // line / arrow: Shift snaps the angle to 15-degree steps
  if (dragging.type === "line" || dragging.type === "arrow") {
    if (e.shiftKey) {
      const len = Math.hypot(dx, dy);
      const angle =
        Math.round(Math.atan2(dy, dx) / ROTATION_STEP) * ROTATION_STEP;
      dx = Math.cos(angle) * len;
      dy = Math.sin(angle) * len;
    }
    s.setDraggingElement(setLinearEnd(dragging, dx, dy));
    return;
  }

  // shapes: Shift = perfect square / circle
  if (e.shiftKey) {
    const size = Math.max(Math.abs(dx), Math.abs(dy));
    dx = Math.sign(dx || 1) * size;
    dy = Math.sign(dy || 1) * size;
  }

  s.setDraggingElement({ ...dragging, width: dx, height: dy });
}

export function onPointerUp(e: PointerEvent, canvas: HTMLElement) {
  if (e.pointerType === "touch") touches.delete(e.pointerId);

  const current = interaction;
  if (current.mode === "idle") return;

  if (current.mode === "gesture") {
    // the gesture ends when either of its two fingers lifts
    if (current.ids.includes(e.pointerId)) interaction = { mode: "idle" };
    return;
  }

  const s = useStore.getState();
  interaction = { mode: "idle" };

  if (canvas.hasPointerCapture(e.pointerId)) {
    canvas.releasePointerCapture(e.pointerId);
  }

  if (current.mode === "panning") {
    s.setPanning(false);
    return;
  }
  if (current.mode === "erasing") {
    const count = Object.keys(current.ids).length;
    s.setErasingIds({});
    if (count > 0) {
      s.deleteByIds(current.ids);
      commitHistory(); // the whole sweep is a single undo step
    }
    return;
  }
  if (
    current.mode === "resizing" ||
    current.mode === "rotating" ||
    current.mode === "editingPoint"
  ) {
    if (current.mode === "resizing" && current.last) {
      // the drag used a light preview of long strokes; finish with the exact one
      if (current.previewEl !== current.startEl) {
        replaceElement(
          resizeElement(
            current.startEl,
            current.handle,
            current.last.pointer,
            current.grabOffset,
            current.last.shift,
          ),
        );
      }
    }
    if (current.moved) commitHistory(); // one undo step per drag
    updateHoverCursor(e, canvas);
    return;
  }

  if (current.mode === "moving") {
    if (current.moved) commitHistory(); // one undo step per drag

    // plain click (no drag) on an already-selected shape inside a multi-selection
    // narrows the selection down to just that shape
    if (
      !current.moved &&
      current.clickedWasSelected &&
      Object.keys(s.selectedElementIds).length > 1
    ) {
      s.setSelected({ [current.clickedId]: true });
    }
    updateHoverCursor(e, canvas);
    return;
  }

  // ---- drawing finished ----
  const dragging = s.draggingElement;
  s.setDraggingElement(null);
  if (!dragging) return;
  // pencil: normalize, add, and stay on the pencil tool for the next stroke
  if (dragging.type === "freedraw") {
    s.addElement(finalizeFreeDraw(dragging));
    commitHistory();
    return;
  }
  let el: SketchElement;
  if (dragging.type === "line" || dragging.type === "arrow") {
    // width/height hold the bounding-box size, so this is the line's rough length
    if (Math.hypot(dragging.width, dragging.height) < MIN_SIZE) return; // stray click
    el = dragging;
  } else {
    const shape = normalizeShape(dragging as ShapeElement);
    if (shape.width < MIN_SIZE && shape.height < MIN_SIZE) return; // stray click
    el = shape;
  }

  s.addElement(el);
  commitHistory();
  // like Excalidraw: after drawing, select the new element and go back to Select.
  s.setSelected({ [el.id]: true });
  s.setTool("select");
}

// Abort whatever the pointer is doing right now, without committing anything.
export function cancelInteraction() {
  const current = interaction;
  interaction = { mode: "idle" };
  const s = useStore.getState();

  // a cancelled move goes back to where it started
  if (current.mode === "moving" && current.moved) {
    s.setElements(
      s.elements.map((el) => {
        const o = current.origins[el.id];
        return o ? { ...el, x: o.x, y: o.y } : el;
      }),
    );
  }
  if (
    (current.mode === "resizing" ||
      current.mode === "rotating" ||
      current.mode === "editingPoint") &&
    current.moved
  ) {
    const s2 = useStore.getState();
    s2.setElements(
      s2.elements.map((el) =>
        el.id === current.startEl.id ? current.startEl : el,
      ),
    );
  }
  s.setDraggingElement(null); // drops a half-drawn shape, line or stroke
  s.setPanning(false);
  s.setErasingIds({}); // faded elements return to normal, nothing is deleted
}

export function onPointerCancel(e: PointerEvent) {
  if (e.pointerType === "touch") touches.delete(e.pointerId);
  // a cancelled third finger must not end the pinch of the other two
  if (
    interaction.mode === "gesture" &&
    !interaction.ids.includes(e.pointerId)
  ) {
    return;
  }
  cancelInteraction();
}

// Must be attached with { passive: false } so preventDefault works.
// Ctrl/Cmd + wheel (and trackpad pinch, which browsers send as ctrl+wheel) = zoom.
// Plain wheel / two-finger scroll = pan.
export function onWheel(e: WheelEvent) {
  e.preventDefault();
  cancelCameraAnimation();

  const s = useStore.getState();

  // Firefox can report deltas in lines instead of pixels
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

export function onDoubleClick(e: MouseEvent) {
  const s = useStore.getState();
  if (s.activeTool !== "select" || s.editingText) return;
  const [wx, wy] = screenToWorld(e.clientX, e.clientY, s);
  const hit = getElementAtPosition(s.elements, [wx, wy], s.zoom);
  if (hit && hit.type === "text") startTextEditing(hit, false);
}
