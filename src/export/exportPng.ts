import rough from "roughjs";
import { renderElement } from "../canvas/renderElement";
import { FONT_NAME } from "../constants";
import { getRotatedBounds } from "../math/geometry";
import { showToast } from "../store/ui";
import { useStore } from "../store/useStore";

const PADDING = 32; // world units around the content
const MAX_SIDE = 8192; // browsers refuse canvases much larger than this
// Safari / iOS cap a canvas at about 16.7 million pixels and fail silently above that
const MAX_PIXELS = 16_000_000;

export async function exportPng() {
  const s = useStore.getState();
  const elements = s.elements.filter((el) => !el.isDeleted);
  if (elements.length === 0) {
    showToast("Nothing to export yet");
    return;
  }

  // make sure the handwriting font is ready before text is drawn
  try {
    await document.fonts.load(`20px ${FONT_NAME}`);
  } catch {
    /* fall back to the backup font */
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of elements) {
    const b = getRotatedBounds(el);
    minX = Math.min(minX, b.minX);
    minY = Math.min(minY, b.minY);
    maxX = Math.max(maxX, b.maxX);
    maxY = Math.max(maxY, b.maxY);
  }
  minX -= PADDING;
  minY -= PADDING;
  maxX += PADDING;
  maxY += PADDING;

  const w = maxX - minX;
  const h = maxY - minY;
  const scale = Math.min(
    2,
    MAX_SIDE / Math.max(w, h),
    Math.sqrt(MAX_PIXELS / (w * h)),
  );

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(w * scale));
  canvas.height = Math.max(1, Math.ceil(h * scale));
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = s.viewBackgroundColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, -minX * scale, -minY * scale);

  const rc = rough.canvas(canvas);
  for (const el of elements) {
    try {
      renderElement(rc, ctx, el);
    } catch (e) {
      console.error("Couldn't export element", el.id, e); // keep going: export the rest
    }
  }

  canvas.toBlob((blob) => {
    if (!blob) {
      showToast("Couldn't create the image");
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `squiggle-${new Date().toISOString().slice(0, 10)}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, "image/png");
}
