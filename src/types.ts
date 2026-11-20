export type Point = [number, number];

export type ToolType =
  | "select"
  | "hand"
  | "rectangle"
  | "diamond"
  | "ellipse"
  | "arrow"
  | "line"
  | "freedraw"
  | "text"
  | "eraser";

export type ElementStyle = {
  strokeColor: string;
  backgroundColor: string;
  strokeWidth: number;
  roughness: number;
  opacity: number;
};

type BaseElement = ElementStyle & {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
  seed: number;
  isDeleted: boolean;
};

export type ShapeElement = BaseElement & {
  type: "rectangle" | "diamond" | "ellipse";
};

export type LinearElement = BaseElement & {
  type: "line" | "arrow";
  points: Point[];
};

export type FreeDrawElement = BaseElement & {
  type: "freedraw";
  points: Point[];
};

export type TextElement = BaseElement & {
  type: "text";
  text: string;
  fontSize: number;
  fontFamily: string;
};

export type SketchElement =
  | ShapeElement
  | LinearElement
  | FreeDrawElement
  | TextElement;

// Camera: screen = world * zoom + scroll
export type Camera = {
  scrollX: number;
  scrollY: number;
  zoom: number; // 1 = 100%
};

// The part of the app state that gets saved and shared
export type PersistedAppState = Camera & {
  viewBackgroundColor: string;
};

export type Scene = {
  version: number;
  elements: SketchElement[];
  appState: PersistedAppState;
};
