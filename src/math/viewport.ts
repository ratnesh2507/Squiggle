import type { Camera, SketchElement } from "../types";
import {
  boundsIntersect,
  getElementCenter,
  getRotatedBounds,
} from "./geometry";
import type { Bounds } from "./geometry";
import { clampZoom } from "./coords";

// The visible area expressed in WORLD coordinates
export function getViewportBounds(
  camera: Camera,
  width: number,
  height: number,
): Bounds {
  return {
    minX: -camera.scrollX / camera.zoom,
    minY: -camera.scrollY / camera.zoom,
    maxX: (width - camera.scrollX) / camera.zoom,
    maxY: (height - camera.scrollY) / camera.zoom,
  };
}

export function getLastVisibleElement(
  elements: SketchElement[],
): SketchElement | null {
  for (let i = elements.length - 1; i >= 0; i--) {
    if (!elements[i].isDeleted) return elements[i];
  }
  return null;
}

// True when the board has content but none of it touches the viewport
export function isContentOffscreen(
  elements: SketchElement[],
  camera: Camera,
  width: number,
  height: number,
): boolean {
  const live = elements.filter((el) => !el.isDeleted);
  if (live.length === 0) return false;

  const viewport = getViewportBounds(camera, width, height);
  return !live.some((el) => boundsIntersect(getRotatedBounds(el), viewport));
}

// Camera that puts the element's center in the middle of the screen (zoom unchanged)
export function getCameraCenteredOn(
  el: SketchElement,
  camera: Camera,
  width: number,
  height: number,
): Camera {
  const [cx, cy] = getElementCenter(el);
  return {
    zoom: camera.zoom,
    scrollX: width / 2 - cx * camera.zoom,
    scrollY: height / 2 - cy * camera.zoom,
  };
}

// Camera that fits all live content in view (never zooms in past 100%)
export function getCameraToFit(
  elements: SketchElement[],
  width: number,
  height: number,
  padding = 90,
): Camera | null {
  const live = elements.filter((el) => !el.isDeleted);
  if (live.length === 0) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of live) {
    const b = getRotatedBounds(el);
    minX = Math.min(minX, b.minX);
    minY = Math.min(minY, b.minY);
    maxX = Math.max(maxX, b.maxX);
    maxY = Math.max(maxY, b.maxY);
  }

  const w = Math.max(maxX - minX, 1);
  const h = Math.max(maxY - minY, 1);
  const zoom = clampZoom(
    Math.min(1, (width - padding * 2) / w, (height - padding * 2) / h),
  );
  return {
    zoom,
    scrollX: width / 2 - ((minX + maxX) / 2) * zoom,
    scrollY: height / 2 - ((minY + maxY) / 2) * zoom,
  };
}
