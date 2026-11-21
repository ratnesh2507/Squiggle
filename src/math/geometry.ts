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

// Axis-aligned bounds of the element AFTER rotation (outer box of the rotated corners).
export function getRotatedBounds(el: SketchElement): Bounds {
  const b = getElementBounds(el);
  if (el.angle === 0) return b;

  const center = getElementCenter(el);
  const corners: Point[] = [
    [b.minX, b.minY],
    [b.maxX, b.minY],
    [b.maxX, b.maxY],
    [b.minX, b.maxY],
  ].map((c) => rotatePoint(c as Point, center, el.angle));

  const xs = corners.map((c) => c[0]);
  const ys = corners.map((c) => c[1]);
  return {
    minX: Math.min(...xs),
    minY: Math.min(...ys),
    maxX: Math.max(...xs),
    maxY: Math.max(...ys),
  };
}

export function boundsIntersect(a: Bounds, b: Bounds): boolean {
  return (
    a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY
  );
}

export function distanceToSegment(p: Point, a: Point, b: Point): number {
  const [px, py] = p;
  const [ax, ay] = a;
  const [bx, by] = b;
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function pointInPolygon(p: Point, poly: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (
      yi > p[1] !== yj > p[1] &&
      p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi
    ) {
      inside = !inside;
    }
  }
  return inside;
}
