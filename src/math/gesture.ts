import { clampZoom, screenToWorld } from "./coords";
import type { Camera, Point } from "../types";

// Two-finger pinch + pan. Given where the two fingers started and where they are
// now (screen pixels), returns the camera that keeps the world point that was
// under the starting midpoint under the current midpoint, scaled by the change
// in finger distance.
export function pinchCamera(
  start: Camera,
  a0: Point,
  b0: Point,
  a1: Point,
  b1: Point,
): Camera {
  const mid0: Point = [(a0[0] + b0[0]) / 2, (a0[1] + b0[1]) / 2];
  const mid1: Point = [(a1[0] + b1[0]) / 2, (a1[1] + b1[1]) / 2];
  const d0 = Math.hypot(a0[0] - b0[0], a0[1] - b0[1]);
  const d1 = Math.hypot(a1[0] - b1[0], a1[1] - b1[1]);

  const ratio = d0 > 1 ? d1 / d0 : 1; // fingers almost on top of each other: no zoom
  const zoom = clampZoom(start.zoom * ratio);
  const [wx, wy] = screenToWorld(mid0[0], mid0[1], start);
  return {
    zoom,
    scrollX: mid1[0] - wx * zoom,
    scrollY: mid1[1] - wy * zoom,
  };
}
