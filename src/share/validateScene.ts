import {
  DEFAULT_BACKGROUND,
  DEFAULT_FONT_SIZE,
  DEFAULT_STYLE,
  FONT_FAMILY,
  SCENE_VERSION,
  ZOOM_MAX,
  ZOOM_MIN,
} from "../constants";
import type { Point, Scene, SketchElement } from "../types";

// Errors with messages that are safe to show to the user
export class SceneError extends Error {}

const MAX_ELEMENTS = 10_000;
const MAX_POINTS = 10_000; // per element
const MAX_TOTAL_POINTS = 200_000; // across the whole board
const MAX_TEXT_LENGTH = 10_000;
const MAX_COORD = 1e6;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj =>
  typeof v === "object" && v !== null && !Array.isArray(v);

// finite number, clamped into [min, max]; null if it isn't a number at all
function num(v: unknown, min = -MAX_COORD, max = MAX_COORD): number | null {
  return typeof v === "number" && Number.isFinite(v)
    ? Math.min(max, Math.max(min, v))
    : null;
}

// Accepted: "transparent", named colors, hex (#rgb, #rgba, #rrggbb, #rrggbbaa),
// and rgb()/rgba()/hsl()/hsla() with plain numbers. Nothing else (no url(), var(), calc()...).
const NUM = String.raw`-?\d+(?:\.\d+)?%?`;
const COLOR_RE = new RegExp(
  [
    "^(?:",
    "[a-zA-Z]{3,20}", // transparent, red, rebeccapurple ...
    "|#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})",
    `|(?:rgb|hsl)a?\\(\\s*${NUM}(?:\\s*,\\s*${NUM}){2,3}\\s*\\)`,
    ")$",
  ].join(""),
);
export function isSafeColor(v: unknown): v is string {
  return typeof v === "string" && v.length <= 64 && COLOR_RE.test(v);
}
function color(v: unknown): string | null {
  return isSafeColor(v) ? v : null;
}

function parsePoints(v: unknown, minCount: number): Point[] | null {
  if (!Array.isArray(v) || v.length < minCount || v.length > MAX_POINTS) {
    return null;
  }
  const out: Point[] = [];
  for (const p of v) {
    if (!Array.isArray(p) || p.length < 2) return null;
    const px = num(p[0]);
    const py = num(p[1]);
    if (px === null || py === null) return null;
    out.push([px, py]);
  }
  return out;
}

function parseElement(raw: unknown): SketchElement | null {
  if (!isObj(raw)) return null;

  const id =
    typeof raw.id === "string" && raw.id.length > 0 && raw.id.length <= 64
      ? raw.id
      : null;
  const x = num(raw.x);
  const y = num(raw.y);
  const width = num(raw.width);
  const height = num(raw.height);
  if (id === null || x === null || y === null) return null;
  if (width === null || height === null) return null;

  const base = {
    id,
    x,
    y,
    width,
    height,
    angle: num(raw.angle, -1e4, 1e4) ?? 0,
    strokeColor: color(raw.strokeColor) ?? DEFAULT_STYLE.strokeColor,
    backgroundColor: color(raw.backgroundColor) ?? "transparent",
    strokeWidth: num(raw.strokeWidth, 0.5, 20) ?? DEFAULT_STYLE.strokeWidth,
    roughness: num(raw.roughness, 0, 3) ?? DEFAULT_STYLE.roughness,
    opacity: num(raw.opacity, 0, 100) ?? DEFAULT_STYLE.opacity,
    seed: Math.floor(num(raw.seed, 0, 2 ** 31) ?? 0),
    isDeleted: false,
  };

  const type = raw.type;

  if (type === "rectangle" || type === "diamond" || type === "ellipse") {
    return { ...base, type };
  }

  if (type === "line" || type === "arrow") {
    const points = parsePoints(raw.points, 2);
    return points ? { ...base, type, points } : null;
  }

  if (type === "freedraw") {
    const points = parsePoints(raw.points, 1);
    return points ? { ...base, type, points } : null;
  }

  if (type === "text") {
    if (typeof raw.text !== "string" || raw.text.length > MAX_TEXT_LENGTH) {
      return null;
    }
    return {
      ...base,
      type,
      text: raw.text,
      fontSize: num(raw.fontSize, 4, 400) ?? DEFAULT_FONT_SIZE,
      fontFamily: FONT_FAMILY, // never trust a font string from outside
    };
  }

  return null; // unknown element type
}

// Turns untrusted data (localStorage, a file, a link) into a safe Scene, or throws SceneError.
export function validateScene(raw: unknown): Scene {
  if (!isObj(raw)) throw new SceneError("This isn't a valid Squiggle board.");

  if (typeof raw.version !== "number") {
    throw new SceneError(
      "This file has no version, so it isn't a Squiggle board.",
    );
  }
  if (raw.version > SCENE_VERSION) {
    throw new SceneError(
      "This board was made with a newer version of Squiggle.",
    );
  }
  if (!Array.isArray(raw.elements)) {
    throw new SceneError("This board has no elements.");
  }
  if (raw.elements.length > MAX_ELEMENTS) {
    throw new SceneError("This board is too large to open.");
  }
  const seen = new Set<string>();
  const elements: SketchElement[] = [];
  let invalid = 0;
  let totalPoints = 0;

  for (const r of raw.elements) {
    if (isObj(r) && r.isDeleted === true) continue; // deleted on purpose, not "invalid"
    const el = parseElement(r);
    if (el && !seen.has(el.id)) {
      if ("points" in el) {
        totalPoints += el.points.length;
        if (totalPoints > MAX_TOTAL_POINTS) {
          throw new SceneError("This board is too large to open.");
        }
      }
      seen.add(el.id);
      elements.push(el);
    } else {
      invalid++;
    }
  }

  // a file where nothing could be read shouldn't wipe the user's board
  if (elements.length === 0 && invalid > 0) {
    throw new SceneError("None of the elements in this board could be read.");
  }

  const a: Obj = isObj(raw.appState) ? raw.appState : {};
  return {
    version: SCENE_VERSION,
    elements,
    appState: {
      scrollX: num(a.scrollX) ?? 0,
      scrollY: num(a.scrollY) ?? 0,
      zoom: num(a.zoom, ZOOM_MIN, ZOOM_MAX) ?? 1,
      viewBackgroundColor: color(a.viewBackgroundColor) ?? DEFAULT_BACKGROUND,
    },
  };
}
