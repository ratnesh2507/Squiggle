import type { RoughCanvas } from "roughjs/bin/canvas";
import type { Drawable, Options } from "roughjs/bin/core";
import { HACHURE_MAX_EXTENT, TEXT_LINE_HEIGHT } from "../constants";
import { getFreeDrawPath } from "../elements/freedraw";
import { getElementBounds } from "../math/geometry";
import type { Point, SketchElement } from "../types";

// ---------- cache of generated rough.js drawings ----------
//
// Generating a rough drawing (especially hachure fill) is the expensive part;
// painting a ready-made Drawable is cheap. Drawings are built in the element's
// LOCAL space (origin at its top-left), so moving an element never invalidates
// them, only a change of size, style or seed does.

const MAX_CACHED_SHAPES = 3000;
const shapeCache = new Map<string, Drawable[]>();

// line, arrow: keyed by the (immutable) points array, so moving reuses it too
const linearCache = new WeakMap<Point[], Map<string, Drawable[]>>();

function remember(key: string, drawables: Drawable[]) {
  if (shapeCache.size >= MAX_CACHED_SHAPES) {
    // drop the oldest quarter; Map iterates in insertion order
    let n = MAX_CACHED_SHAPES / 4;
    for (const k of shapeCache.keys()) {
      shapeCache.delete(k);
      if (--n <= 0) break;
    }
  }
  shapeCache.set(key, drawables);
}

function strokeOptions(el: SketchElement): Options {
  return {
    seed: el.seed,
    stroke: el.strokeColor,
    strokeWidth: el.strokeWidth,
    roughness: el.roughness,
  };
}

const styleKey = (el: SketchElement) =>
  `${el.seed}|${el.strokeColor}|${el.strokeWidth}|${el.roughness}`;

function buildShape(
  rc: RoughCanvas,
  el: SketchElement,
  w: number,
  h: number,
): Drawable[] {
  const gen = rc.generator;
  const options: Options = strokeOptions(el);
  if (el.backgroundColor !== "transparent") {
    options.fill = el.backgroundColor;
    // hachure line count grows with size: huge shapes get a plain fill instead
    options.fillStyle = w + h > HACHURE_MAX_EXTENT ? "solid" : "hachure";
  }

  if (el.type === "rectangle") return [gen.rectangle(0, 0, w, h, options)];
  if (el.type === "ellipse") {
    return [gen.ellipse(w / 2, h / 2, w, h, options)];
  }
  return [
    gen.polygon(
      [
        [w / 2, 0],
        [w, h / 2],
        [w / 2, h],
        [0, h / 2],
      ],
      options,
    ),
  ];
}

function buildLinear(
  rc: RoughCanvas,
  el: SketchElement & { type: "line" | "arrow" },
): Drawable[] {
  const gen = rc.generator;
  const options = strokeOptions(el);
  const pts = el.points;
  if (pts.length < 2) return [];

  const out: Drawable[] =
    pts.length === 2
      ? [gen.line(pts[0][0], pts[0][1], pts[1][0], pts[1][1], options)]
      : [gen.linearPath(pts, options)];

  if (el.type === "arrow") {
    const [x1, y1] = pts[pts.length - 2];
    const [x2, y2] = pts[pts.length - 1];
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len > 0) {
      const headLen = Math.min(16 + el.strokeWidth * 2, len * 0.6);
      const spread = Math.PI / 7; // about 25 degrees
      const angle = Math.atan2(y2 - y1, x2 - x1);
      for (const side of [-1, 1]) {
        out.push(
          gen.line(
            x2,
            y2,
            x2 - headLen * Math.cos(angle + side * spread),
            y2 - headLen * Math.sin(angle + side * spread),
            options,
          ),
        );
      }
    }
  }
  return out;
}

function getShapeDrawables(
  rc: RoughCanvas,
  el: SketchElement,
  w: number,
  h: number,
): Drawable[] {
  const key = `${el.type}|${w}|${h}|${el.backgroundColor}|${styleKey(el)}`;
  let hit = shapeCache.get(key);
  if (!hit) {
    hit = buildShape(rc, el, w, h);
    remember(key, hit);
  }
  return hit;
}

function getLinearDrawables(
  rc: RoughCanvas,
  el: SketchElement & { type: "line" | "arrow" },
): Drawable[] {
  let perPoints = linearCache.get(el.points);
  if (!perPoints) {
    perPoints = new Map();
    linearCache.set(el.points, perPoints);
  }
  const key = `${el.type}|${styleKey(el)}`;
  let hit = perPoints.get(key);
  if (!hit) {
    hit = buildLinear(rc, el);
    perPoints.set(key, hit);
  }
  return hit;
}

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

  ctx.save();
  try {
    ctx.globalAlpha = el.opacity / 100;

    // rotate around the element's center
    ctx.translate(cx, cy);
    ctx.rotate(el.angle);
    ctx.translate(-cx, -cy);

    switch (el.type) {
      case "rectangle":
      case "ellipse":
      case "diamond": {
        ctx.translate(b.minX, b.minY);
        for (const d of getShapeDrawables(rc, el, w, h)) rc.draw(d);
        break;
      }

      case "line":
      case "arrow": {
        ctx.translate(el.x, el.y); // points are relative to x, y
        for (const d of getLinearDrawables(rc, el)) rc.draw(d);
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
    }
  } finally {
    ctx.restore(); // even if drawing threw, so the transform never leaks
  }
}
