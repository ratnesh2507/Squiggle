import { FREEDRAW_SIZE_FACTOR, HIT_THRESHOLD } from "../constants";
import type { Point, SketchElement } from "../types";
import {
  distanceToSegment,
  getElementBounds,
  isPointInBounds,
  pointInPolygon,
  rotatePoint,
} from "./geometry";

// Unfilled shapes are hit only near their outline (like Excalidraw);
// filled shapes are hit anywhere inside.
export function hitTestElement(
  el: SketchElement,
  worldPoint: Point,
  zoom: number,
): boolean {
  if (el.isDeleted) return false;

  const t = HIT_THRESHOLD / zoom; // screen pixels -> world units
  const b = getElementBounds(el);
  const center: Point = [(b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2];

  // un-rotate the pointer into the shape's local (axis-aligned) space
  const local =
    el.angle === 0 ? worldPoint : rotatePoint(worldPoint, center, -el.angle);
  const filled = el.backgroundColor !== "transparent";

  switch (el.type) {
    case "rectangle": {
      if (!isPointInBounds(local, b, t)) return false;
      if (filled) return true;
      const inner = {
        minX: b.minX + t,
        minY: b.minY + t,
        maxX: b.maxX - t,
        maxY: b.maxY - t,
      };
      return !isPointInBounds(local, inner); // inside the border band only
    }

    case "ellipse": {
      const rx = (b.maxX - b.minX) / 2;
      const ry = (b.maxY - b.minY) / 2;
      if (rx <= 0 || ry <= 0) return isPointInBounds(local, b, t);
      // d === 1 exactly on the outline, < 1 inside, > 1 outside
      const d = Math.hypot(
        (local[0] - center[0]) / rx,
        (local[1] - center[1]) / ry,
      );
      const minR = Math.min(rx, ry);
      if (filled) return d <= 1 + t / minR;
      return Math.abs(d - 1) * minR <= t;
    }

    case "diamond": {
      const pts: Point[] = [
        [center[0], b.minY],
        [b.maxX, center[1]],
        [center[0], b.maxY],
        [b.minX, center[1]],
      ];
      if (filled && pointInPolygon(local, pts)) return true;
      return pts.some(
        (p, i) => distanceToSegment(local, p, pts[(i + 1) % pts.length]) <= t,
      );
    }
    case "line":
    case "arrow": {
      const pts = el.points.map(([px, py]) => [el.x + px, el.y + py] as Point);
      for (let i = 0; i < pts.length - 1; i++) {
        if (distanceToSegment(local, pts[i], pts[i + 1]) <= t) return true;
      }
      return false;
    }
    case "freedraw": {
      const reach = t + (el.strokeWidth * FREEDRAW_SIZE_FACTOR) / 2;
      // cheap reject first: hover tests run on every mouse move
      if (!isPointInBounds(local, b, reach)) return false;

      const { x, y, points } = el;
      if (points.length === 1) {
        return (
          Math.hypot(
            local[0] - (x + points[0][0]),
            local[1] - (y + points[0][1]),
          ) <= reach
        );
      }
      for (let i = 0; i < points.length - 1; i++) {
        const a: Point = [x + points[i][0], y + points[i][1]];
        const c: Point = [x + points[i + 1][0], y + points[i + 1][1]];
        if (distanceToSegment(local, a, c) <= reach) return true;
      }
      return false;
    }
    default:
      // freedraw, text: rough bounding-box fallback for now
      return isPointInBounds(local, b, t);
  }
}

// top-most element first
export function getElementAtPosition(
  elements: SketchElement[],
  worldPoint: Point,
  zoom: number,
): SketchElement | null {
  for (let i = elements.length - 1; i >= 0; i--) {
    if (hitTestElement(elements[i], worldPoint, zoom)) return elements[i];
  }
  return null;
}
