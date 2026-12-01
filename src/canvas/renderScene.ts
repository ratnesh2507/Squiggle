import type { RoughCanvas } from "roughjs/bin/canvas";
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
};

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
}: RenderArgs) {
  const ctx = canvas.getContext("2d")!;

  // 1. clear + background, in raw pixel space
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = backgroundColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // 2. camera: device = (world * zoom + scroll) * dpr
  ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * scrollX, dpr * scrollY);

  // 3. draw in world coordinates
  for (const el of elements) {
    // elements under the eraser are drawn faded as a preview
    renderElement(
      rc,
      ctx,
      erasingIds[el.id] ? { ...el, opacity: el.opacity * 0.25 } : el,
    );
  }
  if (draggingElement) {
    renderElement(rc, ctx, draggingElement);
  }

  // 4. selection outlines on top
  renderSelection(ctx, elements, selectedElementIds, zoom);
}
