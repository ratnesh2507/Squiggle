import { HANDLE_SIZE, ROTATE_HANDLE_OFFSET, SELECTION_PAD } from "../constants";
import type { Point, SketchElement } from "../types";
import { getElementBounds, getElementCenter, rotatePoint } from "./geometry";

export type ResizeHandle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";
export type HandleId = ResizeHandle | "rotate" | "start" | "end";
export type Handle = { id: HandleId; point: Point };

// Handle positions in the element's LOCAL (unrotated) frame.
// Rotate the pointer into this frame to hit-test; rotate the canvas to draw them.
export function getHandles(el: SketchElement, zoom: number): Handle[] {
  if (el.type === "line" || el.type === "arrow") {
    const first = el.points[0];
    const last = el.points[el.points.length - 1];
    return [
      { id: "start", point: [el.x + first[0], el.y + first[1]] },
      { id: "end", point: [el.x + last[0], el.y + last[1]] },
    ];
  }

  const b = getElementBounds(el);
  const pad = SELECTION_PAD / zoom;
  const minX = b.minX - pad;
  const minY = b.minY - pad;
  const maxX = b.maxX + pad;
  const maxY = b.maxY + pad;
  const midX = (b.minX + b.maxX) / 2;
  const midY = (b.minY + b.maxY) / 2;

  const handles: Handle[] = [
    { id: "nw", point: [minX, minY] },
    { id: "ne", point: [maxX, minY] },
    { id: "se", point: [maxX, maxY] },
    { id: "sw", point: [minX, maxY] },
  ];
  if (el.type !== "text") {
    // text scales uniformly, so corners only
    handles.push(
      { id: "n", point: [midX, minY] },
      { id: "e", point: [maxX, midY] },
      { id: "s", point: [midX, maxY] },
      { id: "w", point: [minX, midY] },
    );
  }
  handles.push({
    id: "rotate",
    point: [midX, minY - ROTATE_HANDLE_OFFSET / zoom],
  });
  return handles;
}

export function getHandleAt(
  el: SketchElement,
  worldPoint: Point,
  zoom: number,
): HandleId | null {
  const local =
    el.angle === 0
      ? worldPoint
      : rotatePoint(worldPoint, getElementCenter(el), -el.angle);
  const radius = (HANDLE_SIZE / 2 + 4) / zoom; // a bit of forgiveness

  for (const h of getHandles(el, zoom)) {
    if (Math.hypot(local[0] - h.point[0], local[1] - h.point[1]) <= radius) {
      return h.id;
    }
  }
  return null;
}

const DIRECTIONS: Record<ResizeHandle, Point> = {
  nw: [-1, -1],
  n: [0, -1],
  ne: [1, -1],
  e: [1, 0],
  se: [1, 1],
  s: [0, 1],
  sw: [-1, 1],
  w: [-1, 0],
};
const RESIZE_CURSORS = ["ew-resize", "nwse-resize", "ns-resize", "nesw-resize"];

// Resize cursors follow the element's rotation
export function cursorForHandle(handle: HandleId, angle: number): string {
  if (handle === "rotate") return "grab";
  if (handle === "start" || handle === "end") return "crosshair";
  const [dx, dy] = DIRECTIONS[handle];
  const deg =
    (((((Math.atan2(dy, dx) + angle) * 180) / Math.PI) % 180) + 180) % 180;
  return RESIZE_CURSORS[Math.round(deg / 45) % 4];
}
