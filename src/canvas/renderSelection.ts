import { getElementBounds } from "../math/geometry";
import type { SketchElement } from "../types";

// Called with the world-space camera transform already applied.
// Sizes are divided by zoom so the outline looks the same at every zoom level.
export function renderSelection(
  ctx: CanvasRenderingContext2D,
  elements: SketchElement[],
  selectedIds: Record<string, true>,
  zoom: number,
) {
  const pad = 6 / zoom;

  ctx.save();
  ctx.strokeStyle = "#818cf8";
  ctx.lineWidth = 1.5 / zoom;
  ctx.setLineDash([6 / zoom, 4 / zoom]);

  for (const el of elements) {
    if (el.isDeleted || !selectedIds[el.id]) continue;

    const b = getElementBounds(el);
    const w = b.maxX - b.minX;
    const h = b.maxY - b.minY;
    const cx = b.minX + w / 2;
    const cy = b.minY + h / 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(el.angle);
    ctx.translate(-cx, -cy);
    ctx.strokeRect(b.minX - pad, b.minY - pad, w + pad * 2, h + pad * 2);
    ctx.restore();
  }

  ctx.restore();
}
