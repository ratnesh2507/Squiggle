import type { RoughCanvas } from "roughjs/bin/canvas";
import type { Options } from "roughjs/bin/core";
import { getElementBounds } from "../math/geometry";
import type { SketchElement } from "../types";

export function renderElement(
  rc: RoughCanvas,
  ctx: CanvasRenderingContext2D,
  el: SketchElement,
) {
  if (el.isDeleted) return;

  //normalization: width/height can be negative while dragging
  const b = getElementBounds(el);
  const w = b.maxX - b.minX;
  const h = b.maxY - b.minY;
  if (w < 1 && h < 1) return; // nothing to draw yet

  const cx = b.minX + w / 2;
  const cy = b.minY + h / 2;

  const options: Options = {
    seed: el.seed,
    stroke: el.strokeColor,
    strokeWidth: el.strokeWidth,
    roughness: el.roughness,
  };
  if (el.backgroundColor !== "transparent") {
    options.fill = el.backgroundColor;
    options.fillStyle = "hachure";
  }

  ctx.save();
  ctx.globalAlpha = el.opacity / 100;

  // rotate around the element's center
  ctx.translate(cx, cy);
  ctx.rotate(el.angle);
  ctx.translate(-cx, -cy);

  switch (el.type) {
    case "rectangle":
      rc.rectangle(b.minX, b.minY, w, h, options);
      break;
    case "ellipse":
      rc.ellipse(cx, cy, w, h, options);
      break;
    case "diamond":
      rc.polygon(
        [
          [cx, b.minY],
          [b.maxX, cy],
          [cx, b.maxY],
          [b.minX, cy],
        ],
        options,
      );
      break;
    default:
      // line, arrow, freedraw, text: added later
      break;
  }

  ctx.restore();
}
