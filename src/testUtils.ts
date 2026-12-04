import type { SketchElement } from "./types";

// Small element factories for tests.
export function rect(over: Partial<SketchElement> = {}): SketchElement {
  return {
    id: "r1",
    type: "rectangle",
    x: 100,
    y: 50,
    width: 200,
    height: 100,
    angle: 0,
    strokeColor: "#e3e3e3",
    backgroundColor: "transparent",
    strokeWidth: 2,
    roughness: 1,
    opacity: 100,
    seed: 1,
    isDeleted: false,
    ...over,
  } as SketchElement;
}
