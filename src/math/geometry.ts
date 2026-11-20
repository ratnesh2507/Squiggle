import type { Point, SketchElement } from "../types";

export type Bounds = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
};
// Unrotated bounds. Handles negative width/height (drawing right-to-left or bottom-to-top).
export function getElementBounds(el: SketchElement): Bounds {
  const x2 = el.x + el.width;
  const y2 = el.y + el.height;
  return {
    minX: Math.min(el.x, x2),
    minY: Math.min(el.y, y2),
    maxX: Math.max(el.x, x2),
    maxY: Math.max(el.y, y2),
  };
}

export function getElementCenter(el: SketchElement): Point {
  return [el.x + el.width / 2, el.y + el.height / 2];
}

// Rotate a point around a center by `angle` radians
export function rotatePoint(point: Point, center: Point, angle: number): Point {
  const [px, py] = point;
  const [cx, cy] = center;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = px - cx;
  const dy = py - cy;
  return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos];
}

export function isPointInBounds(
  [x, y]: Point,
  b: Bounds,
  padding = 0,
): boolean {
  return (
    x >= b.minX - padding &&
    x <= b.maxX + padding &&
    y >= b.minY - padding &&
    y <= b.maxY + padding
  );
}
