import type { RoughCanvas } from "roughjs/bin/canvas";
import {
  boundsIntersect,
  getRotatedBounds,
  type Bounds,
} from "../math/geometry";
import { getViewportBounds } from "../math/viewport";
import type { SketchElement } from "../types";
import { renderElement } from "./renderElement";
import { renderSelection } from "./renderSelection";

type RenderArgs = {
  canvas: HTMLCanvasElement;
  rc: RoughCanvas;
  elements: SketchElement[];
  draggingElement: SketchElement | null;
  selectedElementIds: Record<string, true>;
  scrollX: number;
  scrollY: number;
  zoom: number;
  backgroundColor: string;
  dpr: number;
  erasingIds: Record<string, true>;
  hiddenElementId: string | null;
  showHandles: boolean;
};

// world units of slack around the viewport, so thick strokes and arrowheads
// that poke past an element's bounds are never culled while still visible
const CULL_MARGIN = 120;

// One broken element must not stop the rest of the board from drawing.
function safeRender(
  rc: RoughCanvas,
  ctx: CanvasRenderingContext2D,
  el: SketchElement,
) {
  try {
    renderElement(rc, ctx, el);
  } catch (e) {
    console.error("Couldn't draw element", el.id, e);
  }
}

export function renderScene({
  canvas,
  rc,
  elements,
  draggingElement,
  selectedElementIds,
  scrollX,
  scrollY,
  zoom,
  backgroundColor,
  dpr,
  erasingIds,
  hiddenElementId,
  showHandles,
}: RenderArgs) {
  const ctx = canvas.getContext("2d")!;

  // 1. clear + background, in raw pixel space
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = backgroundColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // 2. camera: device = (world * zoom + scroll) * dpr
  ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * scrollX, dpr * scrollY);

  // 3. draw in world coordinates, skipping what is off screen
  const view = getViewportBounds(
    { scrollX, scrollY, zoom },
    canvas.width / dpr,
    canvas.height / dpr,
  );
  const viewport: Bounds = {
    minX: view.minX - CULL_MARGIN,
    minY: view.minY - CULL_MARGIN,
    maxX: view.maxX + CULL_MARGIN,
    maxY: view.maxY + CULL_MARGIN,
  };

  // the text being edited is drawn by the <textarea>, not the canvas
  const visible = hiddenElementId
    ? elements.filter((el) => el.id !== hiddenElementId)
    : elements;

  for (const el of visible) {
    if (el.isDeleted) continue;
    try {
      if (!boundsIntersect(getRotatedBounds(el), viewport)) continue;
    } catch {
      continue; // malformed element: skip it
    }
    safeRender(
      rc,
      ctx,
      erasingIds[el.id] ? { ...el, opacity: el.opacity * 0.25 } : el,
    );
  }
  if (draggingElement) safeRender(rc, ctx, draggingElement);

  try {
    renderSelection(ctx, visible, selectedElementIds, zoom, showHandles);
  } catch (e) {
    console.error("Couldn't draw the selection", e);
  }
}
