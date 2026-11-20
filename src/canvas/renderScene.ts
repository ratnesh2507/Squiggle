import type { RoughCanvas } from "roughjs/bin/canvas";
import type { SketchElement } from "../types";
import { renderElement } from "./renderElement";

type RenderArgs = {
  canvas: HTMLCanvasElement;
  rc: RoughCanvas;
  elements: SketchElement[];
  draggingElement: SketchElement | null;
  scrollX: number;
  scrollY: number;
  zoom: number;
  backgroundColor: string;
  dpr: number;
};

export function renderScene({
  canvas,
  rc,
  elements,
  draggingElement,
  scrollX,
  scrollY,
  zoom,
  backgroundColor,
  dpr,
}: RenderArgs) {
  const ctx = canvas.getContext("2d")!;

  // 1. clear + background, in raw pixel space
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = backgroundColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // 2. camera: world -> screen -> device pixels, in one matrix
  //    device = (world * zoom + scroll) * dpr
  ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * scrollX, dpr * scrollY);

  // 3. draw in world coordinates
  for (const el of elements) {
    renderElement(rc, ctx, el);
  }
  if (draggingElement) {
    renderElement(rc, ctx, draggingElement);
  }
}
