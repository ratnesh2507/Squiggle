import { DEFAULT_STYLE } from "../constants";
import type { ElementStyle, ShapeElement } from "../types";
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
