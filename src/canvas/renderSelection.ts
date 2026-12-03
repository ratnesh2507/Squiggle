import { HANDLE_SIZE, SELECTION_PAD } from "../constants";
import { getElementBounds, getElementCenter } from "../math/geometry";
import { getHandles } from "../math/handles";
import type { SketchElement } from "../types";

// Called with the world-space camera transform already applied.
// Sizes are divided by zoom so everything looks the same at every zoom level.
export function renderSelection(
  ctx: CanvasRenderingContext2D,
  elements: SketchElement[],
  selectedIds: Record<string, true>,
  zoom: number,
  showHandles: boolean,
) {
  const selected = elements.filter((el) => !el.isDeleted && selectedIds[el.id]);
  const single = showHandles && selected.length === 1 ? selected[0] : null;
  const pad = SELECTION_PAD / zoom;
  const hs = HANDLE_SIZE / zoom;

  ctx.save();
  ctx.strokeStyle = "#818cf8";
  ctx.lineWidth = 1.5 / zoom;

  for (const el of selected) {
    const b = getElementBounds(el);
    const [cx, cy] = getElementCenter(el);
    const hasHandles = single === el;
    const isLine = el.type === "line" || el.type === "arrow";

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(el.angle);
    ctx.translate(-cx, -cy);

    // a lone selected line shows just its endpoint handles, no box
    if (!(hasHandles && isLine)) {
      ctx.setLineDash([6 / zoom, 4 / zoom]);
      ctx.strokeRect(
        b.minX - pad,
        b.minY - pad,
        b.maxX - b.minX + pad * 2,
        b.maxY - b.minY + pad * 2,
      );
      ctx.setLineDash([]);
    }

    if (hasHandles) {
      const handles = getHandles(el, zoom);

      const rotate = handles.find((h) => h.id === "rotate");
      if (rotate) {
        ctx.beginPath();
        ctx.moveTo(rotate.point[0], b.minY - pad);
        ctx.lineTo(rotate.point[0], rotate.point[1]);
        ctx.stroke();
      }

      ctx.fillStyle = "#121212";
      for (const h of handles) {
        ctx.beginPath();
        if (h.id === "rotate" || h.id === "start" || h.id === "end") {
          ctx.arc(h.point[0], h.point[1], hs / 2, 0, Math.PI * 2);
        } else {
          ctx.rect(h.point[0] - hs / 2, h.point[1] - hs / 2, hs, hs);
        }
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  ctx.restore();
}
