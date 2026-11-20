import { ZOOM_MAX, ZOOM_MIN } from "../constants";
import type { Camera, Point } from "../types";

// camera convention: screen = world * zoom + scroll
// so the canvas transform is: ctx.translate(scrollX, scrollY); ctx.scale(zoom, zoom)

export function screenToWorld(
  screenX: number,
  screenY: number,
  camera: Camera,
): Point {
  return [
    (screenX - camera.scrollX) / camera.zoom,
    (screenY - camera.scrollY) / camera.zoom,
  ];
}

export function worldToScreen(
  worldX: number,
  worldY: number,
  camera: Camera,
): Point {
  return [
    worldX * camera.zoom + camera.scrollX,
    worldY * camera.zoom + camera.scrollY,
  ];
}

export function clampZoom(zoom: number): number {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom));
}

// Zoom while keeping the world point under (screenX, screenY) fixed.
export function zoomAtPoint(
  camera: Camera,
  screenX: number,
  screenY: number,
  newZoom: number,
): Camera {
  const zoom = clampZoom(newZoom);
  const [wx, wy] = screenToWorld(screenX, screenY, camera);
  return {
    zoom,
    scrollX: screenX - wx * zoom,
    scrollY: screenY - wy * zoom,
  };
}
