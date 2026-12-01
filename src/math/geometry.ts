import type { Point, SketchElement } from "../types";

export type Bounds = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
};
// Unrotated bounds. Handles negative width/height (shapes drawn right-to-left),
// and computes bounds from `points` for line, arrow and freedraw.
export function getElementBounds(el: SketchElement): Bounds {
  if (el.type === "line" || el.type === "arrow" || el.type === "freedraw") {
    if (el.points.length > 0) {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const [px, py] of el.points) {
        if (px < minX) minX = px;
        if (py < minY) minY = py;
        if (px > maxX) maxX = px;
        if (py > maxY) maxY = py;
      }
      return {
        minX: el.x + minX,
        minY: el.y + minY,
        maxX: el.x + maxX,
        maxY: el.y + maxY,
      };
    }
  }

  const x2 = el.x + el.width;
  const y2 = el.y + el.height;
  return {
    minX: Math.min(el.x, x2),
    minY: Math.min(el.y, y2),
    maxX: Math.max(el.x, x2),
    maxY: Math.max(el.y, y2),
  };
}

// Center of the element's bounds (rotation pivot)
export function getElementCenter(el: SketchElement): Point {
  const b = getElementBounds(el);
  return [(b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2];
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
