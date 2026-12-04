import type { ElementStyle, ToolType } from "./types";

export const SCENE_VERSION = 1;
export const STORAGE_KEY = "board:scene";

export const ZOOM_MIN = 0.1;
export const ZOOM_MAX = 30;
export const ZOOM_STEP = 1.1; // multiply/divide per wheel tick or button click

export const HANDLE_SIZE = 8; // screen pixels (don't scale with zoom)
export const HIT_THRESHOLD = 6; // screen pixels of forgiveness when clicking

export const DEFAULT_BACKGROUND = "#121212";

export const DEFAULT_STYLE: ElementStyle = {
  strokeColor: "#e3e3e3",
  backgroundColor: "transparent",
  strokeWidth: 2,
  roughness: 1,
  opacity: 100,
};

export const TOOL_SHORTCUTS: Record<string, ToolType> = {
  v: "select",
  h: "hand",
  r: "rectangle",
  d: "diamond",
  o: "ellipse",
  a: "arrow",
  l: "line",
  p: "freedraw",
  t: "text",
  e: "eraser",
};

export const WHEEL_ZOOM_SENSITIVITY = 0.002; // zoom factor = exp(-deltaY * this)

export const FREEDRAW_SIZE_FACTOR = 4; // perfect-freehand size = strokeWidth * this
export const FREEDRAW_MIN_POINT_DISTANCE = 1.5; // screen pixels between recorded points

export const FONT_NAME = "Caveat";
export const FONT_FAMILY = `"${FONT_NAME}", "Comic Sans MS", cursive`;
export const DEFAULT_FONT_SIZE = 28;
export const TEXT_LINE_HEIGHT = 1.25; // unitless multiplier of fontSize

export const SELECTION_PAD = 6; // screen px between element and its selection box
export const ROTATE_HANDLE_OFFSET = 24; // screen px above the box
export const MIN_ELEMENT_SIZE = 4; // world units
export const HACHURE_MAX_EXTENT = 20_000; // world units; bigger filled shapes get a solid fill (hachure lines are expensive)
export const ROTATION_STEP = Math.PI / 12; // Shift snaps rotation to 15 degrees
