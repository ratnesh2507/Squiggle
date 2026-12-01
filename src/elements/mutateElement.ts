import type {
  FreeDrawElement,
  LinearElement,
  Point,
  ShapeElement,
  SketchElement,
} from "../types";

export const SHAPE_TYPES = ["rectangle", "ellipse", "diamond"] as const;

export function isShapeElement(el: SketchElement): el is ShapeElement {
  return (SHAPE_TYPES as readonly string[]).includes(el.type);
}

// While dragging up/left, width/height go negative.
// On commit, flip so x/y is the true top-left and sizes are positive.

export function normalizeShape(el: ShapeElement): ShapeElement {
  return {
    ...el,
    x: el.width < 0 ? el.x + el.width : el.x,
    y: el.height < 0 ? el.y + el.height : el.y,
    width: Math.abs(el.width),
    height: Math.abs(el.height),
  };
}

// Set the end point of a two-point line/arrow (dx, dy relative to its start)
export function setLinearEnd(
  el: LinearElement,
  dx: number,
  dy: number,
): LinearElement {
  return {
    ...el,
    points: [
      [0, 0],
      [dx, dy],
    ],
    width: Math.abs(dx),
    height: Math.abs(dy),
  };
}

// After drawing: make x/y the top-left of the stroke's bounds and shift the
// points to match, so width/height are meaningful and resize works later.
export function finalizeFreeDraw(el: FreeDrawElement): FreeDrawElement {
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
    ...el,
    x: el.x + minX,
    y: el.y + minY,
    width: maxX - minX,
    height: maxY - minY,
    points: el.points.map(([px, py]) => [px - minX, py - minY] as Point),
  };
}
