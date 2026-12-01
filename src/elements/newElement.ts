import {
  DEFAULT_FONT_SIZE,
  DEFAULT_STYLE,
  FONT_FAMILY,
  TEXT_LINE_HEIGHT,
} from "../constants";
import type {
  ElementStyle,
  FreeDrawElement,
  LinearElement,
  ShapeElement,
  TextElement,
} from "../types";

import { newId, newSeed } from "../utils/id";

export function newShapeElement(
  type: ShapeElement["type"],
  x: number,
  y: number,
  style: ElementStyle = DEFAULT_STYLE,
): ShapeElement {
  return {
    ...style,
    id: newId(),
    type,
    x,
    y,
    width: 0,
    height: 0,
    angle: 0,
    seed: newSeed(),
    isDeleted: false,
  };
}

export function newLinearElement(
  type: LinearElement["type"],
  x: number,
  y: number,
  style: ElementStyle = DEFAULT_STYLE,
): LinearElement {
  return {
    ...style,
    id: newId(),
    type,
    x,
    y,
    width: 0,
    height: 0,
    angle: 0,
    seed: newSeed(),
    isDeleted: false,
    points: [
      [0, 0],
      [0, 0],
    ],
  };
}

export function newFreeDrawElement(
  x: number,
  y: number,
  style: ElementStyle = DEFAULT_STYLE,
): FreeDrawElement {
  return {
    ...style,
    id: newId(),
    type: "freedraw",
    x,
    y,
    width: 0,
    height: 0,
    angle: 0,
    seed: newSeed(),
    isDeleted: false,
    points: [[0, 0]],
  };
}

export function newTextElement(
  x: number,
  y: number,
  style: ElementStyle = DEFAULT_STYLE,
): TextElement {
  return {
    ...style,
    id: newId(),
    type: "text",
    x,
    y,
    width: 0,
    height: DEFAULT_FONT_SIZE * TEXT_LINE_HEIGHT,
    angle: 0,
    seed: newSeed(),
    isDeleted: false,
    text: "",
    fontSize: DEFAULT_FONT_SIZE,
    fontFamily: FONT_FAMILY,
  };
}
