import getStroke from "perfect-freehand";
import { FREEDRAW_SIZE_FACTOR } from "../constants";
import type { FreeDrawElement, Point } from "../types";

// Elements are immutable, so a given `points` array never changes.
// Keying on it means moving a stroke (new element, same points) reuses the path.
const cache = new WeakMap<
  FreeDrawElement["points"],
  { size: number; path: Path2D | null }
>();

// Outline path in the element's LOCAL coordinates (draw it after translate(x, y)).
export function getFreeDrawPath(el: FreeDrawElement): Path2D | null {
  const size = el.strokeWidth * FREEDRAW_SIZE_FACTOR;

  const cached = cache.get(el.points);
  if (cached && cached.size === size) return cached.path;

  const outline = getStroke(el.points, {
    size,
    thinning: 0.6,
    smoothing: 0.5,
    streamline: 0.5,
    simulatePressure: true,
    last: true, // always treat as finished, so the shape doesn't jump on release
  });

  let path: Path2D | null = null;
  if (outline.length > 0) {
    path = new Path2D();
    path.moveTo(outline[0][0], outline[0][1]);
    for (let i = 0; i < outline.length; i++) {
      const [x0, y0] = outline[i];
      const [x1, y1] = outline[(i + 1) % outline.length];
      // quadratic curve through midpoints = smooth outline
      path.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
    }
    path.closePath();
  }

  cache.set(el.points, { size, path });
  return path;
}

// A lighter copy of a point list for live previews (e.g. while resizing a long
// stroke). Always keeps the first and last points and the four extremes, so
// the bounds are identical to the original, and spreads the rest evenly.
export function decimatePoints(points: Point[], max: number): Point[] {
  if (points.length <= max) return points;

  const keep = new Set<number>([0, points.length - 1]);
  let iMinX = 0;
  let iMaxX = 0;
  let iMinY = 0;
  let iMaxY = 0;
  for (let i = 1; i < points.length; i++) {
    if (points[i][0] < points[iMinX][0]) iMinX = i;
    if (points[i][0] > points[iMaxX][0]) iMaxX = i;
    if (points[i][1] < points[iMinY][1]) iMinY = i;
    if (points[i][1] > points[iMaxY][1]) iMaxY = i;
  }
  keep.add(iMinX).add(iMaxX).add(iMinY).add(iMaxY);

  const stride = Math.ceil(points.length / Math.max(1, max - keep.size));
  for (let i = 0; i < points.length; i += stride) keep.add(i);

  return [...keep].sort((a, b) => a - b).map((i) => points[i]);
}
