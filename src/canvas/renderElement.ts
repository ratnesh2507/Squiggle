import type { RoughCanvas } from "roughjs/bin/canvas";
import type { Options } from "roughjs/bin/core";
import { getElementBounds } from "../math/geometry";
import type { Point, SketchElement } from "../types";
import { getFreeDrawPath } from "../elements/freedraw";
import { TEXT_LINE_HEIGHT } from "../constants";

export function renderElement(
  rc: RoughCanvas,
  ctx: CanvasRenderingContext2D,
  el: SketchElement,
) {
  if (el.isDeleted) return;

  // normalize: width/height can be negative while dragging
  const b = getElementBounds(el);
  const w = b.maxX - b.minX;
  const h = b.maxY - b.minY;
  if (el.type !== "freedraw" && w < 1 && h < 1) return; // nothing to draw yet

  const cx = b.minX + w / 2;
  const cy = b.minY + h / 2;

  // lines and arrows never have a fill
  const strokeOptions: Options = {
    seed: el.seed,
    stroke: el.strokeColor,
    strokeWidth: el.strokeWidth,
    roughness: el.roughness,
  };

  const options: Options = { ...strokeOptions };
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

    case "line":
    case "arrow": {
      const pts = el.points.map(([px, py]) => [el.x + px, el.y + py] as Point);
      if (pts.length < 2) break;

      if (pts.length === 2) {
        rc.line(pts[0][0], pts[0][1], pts[1][0], pts[1][1], strokeOptions);
      } else {
        rc.linearPath(pts, strokeOptions);
      }

      if (el.type === "arrow") {
        const [x1, y1] = pts[pts.length - 2];
        const [x2, y2] = pts[pts.length - 1];
        const len = Math.hypot(x2 - x1, y2 - y1);
        if (len > 0) {
          const headLen = Math.min(16 + el.strokeWidth * 2, len * 0.6);
          const spread = Math.PI / 7; // about 25 degrees
          const angle = Math.atan2(y2 - y1, x2 - x1);
          for (const side of [-1, 1]) {
            rc.line(
              x2,
              y2,
              x2 - headLen * Math.cos(angle + side * spread),
              y2 - headLen * Math.sin(angle + side * spread),
              strokeOptions,
            );
          }
        }
      }
      break;
    }
    case "freedraw": {
      const path = getFreeDrawPath(el);
      if (!path) break;
      ctx.translate(el.x, el.y); // path is in local coordinates
      ctx.fillStyle = el.strokeColor;
      ctx.fill(path);
      break;
    }
    case "text": {
      ctx.font = `${el.fontSize}px ${el.fontFamily}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = el.strokeColor;
      const lineHeight = el.fontSize * TEXT_LINE_HEIGHT;
      el.text.split("\n").forEach((line, i) => {
        ctx.fillText(line, el.x, el.y + i * lineHeight + lineHeight / 2);
      });
      break;
    }
    default:
      // freedraw, text: added later
      break;
  }

  ctx.restore();
}
