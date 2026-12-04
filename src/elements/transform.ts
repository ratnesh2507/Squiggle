import { MIN_ELEMENT_SIZE, ROTATION_STEP } from "../constants";
import { getElementBounds, rotatePoint } from "../math/geometry";
import type { ResizeHandle } from "../math/handles";
import type { LinearElement, Point, SketchElement } from "../types";
import { measureText } from "./text";

const EPS = 1e-6;

type Span = { lo: number; hi: number; flipped: boolean };

// The low edge (west / north) is being dragged to `q`; `pinned` (the high edge) stays put.
function dragLowEdge(q: number, pinned: number, canFlip: boolean): Span {
  if (q <= pinned - MIN_ELEMENT_SIZE)
    return { lo: q, hi: pinned, flipped: false };
  if (canFlip) {
    return {
      lo: pinned,
      hi: Math.max(q, pinned + MIN_ELEMENT_SIZE),
      flipped: true,
    };
  }
  return { lo: pinned - MIN_ELEMENT_SIZE, hi: pinned, flipped: false };
}

// The high edge (east / south) is being dragged to `q`; `pinned` (the low edge) stays put.
function dragHighEdge(q: number, pinned: number, canFlip: boolean): Span {
  if (q >= pinned + MIN_ELEMENT_SIZE)
    return { lo: pinned, hi: q, flipped: false };
  if (canFlip) {
    return {
      lo: Math.min(q, pinned - MIN_ELEMENT_SIZE),
      hi: pinned,
      flipped: true,
    };
  }
  return { lo: pinned, hi: pinned + MIN_ELEMENT_SIZE, flipped: false };
}

export function resizeElement(
  start: SketchElement,
  handle: ResizeHandle,
  pointer: Point,
  grabOffset: Point, // local-frame offset between pointer and the handle's true edge at drag start
  keepAspect: boolean,
): SketchElement {
  const b = getElementBounds(start);
  const c0: Point = [(b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2];

  // 1. pointer into the element's own (unrotated) frame
  const q =
    start.angle === 0 ? pointer : rotatePoint(pointer, c0, -start.angle);
  const qx = q[0] - grabOffset[0];
  const qy = q[1] - grabOffset[1];

  // 2. move the dragged edge(s); the opposite edge stays pinned
  const movesW = handle.includes("w");
  const movesE = handle.includes("e");
  const movesN = handle.includes("n");
  const movesS = handle.includes("s");

  // Dragging an edge past the opposite one flips the element over it.
  // Not for text (it would mirror the letters) and not for Shift-resizes of a
  // corner, which keep their proportions and so stop at the minimum size.
  const canFlip = start.type !== "text" && !(keepAspect && handle.length === 2);

  let { minX, minY, maxX, maxY } = b;
  let flipX = false;
  let flipY = false;
  if (movesW) {
    ({ lo: minX, hi: maxX, flipped: flipX } = dragLowEdge(qx, maxX, canFlip));
  } else if (movesE) {
    ({ lo: minX, hi: maxX, flipped: flipX } = dragHighEdge(qx, minX, canFlip));
  }
  if (movesN) {
    ({ lo: minY, hi: maxY, flipped: flipY } = dragLowEdge(qy, maxY, canFlip));
  } else if (movesS) {
    ({ lo: minY, hi: maxY, flipped: flipY } = dragHighEdge(qy, minY, canFlip));
  }

  // 3. corners: uniform scale for Shift, and always for text (it scales the font)
  const ow = b.maxX - b.minX;
  const oh = b.maxY - b.minY;
  let fontSize: number | undefined;

  if (handle.length === 2 && ow > 0 && oh > 0) {
    if (keepAspect || start.type === "text") {
      let scale = Math.max((maxX - minX) / ow, (maxY - minY) / oh);
      scale = Math.max(scale, MIN_ELEMENT_SIZE / Math.min(ow, oh));
      const nw = ow * scale;
      const nh = oh * scale;
      if (movesW) minX = maxX - nw;
      else maxX = minX + nw;
      if (movesN) minY = maxY - nh;
      else maxY = minY + nh;

      if (start.type === "text") {
        fontSize = Math.max(8, start.fontSize * scale);
        const size = measureText(start.text, fontSize, start.fontFamily);
        if (movesW) minX = maxX - size.width;
        else maxX = minX + size.width;
        if (movesN) minY = maxY - size.height;
        else maxY = minY + size.height;
      }
    }
  }

  // 4. the new center, rotated back into world space
  const nw = maxX - minX;
  const nh = maxY - minY;
  const newCenter: Point = [(minX + maxX) / 2, (minY + maxY) / 2];
  const wc =
    start.angle === 0 ? newCenter : rotatePoint(newCenter, c0, start.angle);
  const left = wc[0] - nw / 2;
  const top = wc[1] - nh / 2;

  // 5. write the result back, per element kind
  if (
    start.type === "line" ||
    start.type === "arrow" ||
    start.type === "freedraw"
  ) {
    const sx = ow > EPS ? nw / ow : 1;
    const sy = oh > EPS ? nh / oh : 1;
    const abs = start.points.map(([px, py]) => {
      const ux = flipX ? b.maxX - (start.x + px) : start.x + px - b.minX;
      const uy = flipY ? b.maxY - (start.y + py) : start.y + py - b.minY;
      return [left + ux * sx, top + uy * sy] as Point;
    });
    const [ox, oy] = abs[0];
    return {
      ...start,
      x: ox,
      y: oy,
      width: nw,
      height: nh,
      points: abs.map(([ax, ay]) => [ax - ox, ay - oy] as Point),
    };
  }

  if (start.type === "text") {
    return {
      ...start,
      x: left,
      y: top,
      width: nw,
      height: nh,
      fontSize: fontSize ?? start.fontSize,
    };
  }

  return { ...start, x: left, y: top, width: nw, height: nh };
}

// Rotation by the pointer's angle change around the center (no jump at drag start)
export function getRotatedAngle(
  startAngle: number,
  center: Point,
  startPointer: Point,
  pointer: Point,
  snap: boolean,
): number {
  const a0 = Math.atan2(
    startPointer[1] - center[1],
    startPointer[0] - center[0],
  );
  const a1 = Math.atan2(pointer[1] - center[1], pointer[0] - center[0]);
  let angle = startAngle + (a1 - a0);
  if (snap) angle = Math.round(angle / ROTATION_STEP) * ROTATION_STEP;
  const TAU = Math.PI * 2;
  return ((angle % TAU) + TAU) % TAU;
}

// Move one end of a line/arrow. Returns null if it would collapse to a point.
export function moveLinearPoint(
  el: LinearElement,
  index: 0 | 1,
  pointer: Point,
  snap: boolean,
): LinearElement | null {
  const first = el.points[0];
  const last = el.points[el.points.length - 1];
  const ends: [Point, Point] = [
    [el.x + first[0], el.y + first[1]],
    [el.x + last[0], el.y + last[1]],
  ];
  const other = ends[1 - index];

  let target = pointer;
  if (snap) {
    const dx = pointer[0] - other[0];
    const dy = pointer[1] - other[1];
    const len = Math.hypot(dx, dy);
    const angle =
      Math.round(Math.atan2(dy, dx) / ROTATION_STEP) * ROTATION_STEP;
    target = [
      other[0] + Math.cos(angle) * len,
      other[1] + Math.sin(angle) * len,
    ];
  }

  if (
    Math.hypot(target[0] - other[0], target[1] - other[1]) < MIN_ELEMENT_SIZE
  ) {
    return null;
  }

  ends[index] = target;
  const dx = ends[1][0] - ends[0][0];
  const dy = ends[1][1] - ends[0][1];
  return {
    ...el,
    x: ends[0][0],
    y: ends[0][1],
    points: [
      [0, 0],
      [dx, dy],
    ],
    width: Math.abs(dx),
    height: Math.abs(dy),
  };
}
