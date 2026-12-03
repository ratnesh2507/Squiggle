import type { ElementStyle, SketchElement } from "../types";
import { useStore } from "./useStore";

export type StyleKey = keyof ElementStyle;

// Which style properties make sense for which kinds of element
export function styleAppliesToType(
  type: SketchElement["type"],
  key: StyleKey,
): boolean {
  switch (key) {
    case "backgroundColor":
      return type === "rectangle" || type === "diamond" || type === "ellipse";
    case "strokeWidth":
      return type !== "text";
    case "roughness":
      return type !== "freedraw" && type !== "text";
    default:
      return true; // strokeColor, opacity
  }
}

export const styleApplies = (el: SketchElement, key: StyleKey) =>
  styleAppliesToType(el.type, key);

// Sets the style for future elements, and updates the selection when Select is active.
// Does NOT commit history: the caller decides (swatch = now, slider = debounced).
export function applyStyle(patch: Partial<ElementStyle>) {
  const s = useStore.getState();
  s.setCurrentStyle(patch);

  if (s.activeTool !== "select") return;
  const ids = s.selectedElementIds;
  if (Object.keys(ids).length === 0) return;

  let changed = false;
  const elements = s.elements.map((el) => {
    if (!ids[el.id] || el.isDeleted) return el;

    const next: Record<string, unknown> = {};
    for (const key of Object.keys(patch) as StyleKey[]) {
      if (styleApplies(el, key) && el[key] !== patch[key])
        next[key] = patch[key];
    }
    if (Object.keys(next).length === 0) return el;

    changed = true;
    return { ...el, ...next } as SketchElement;
  });

  if (changed) s.setElements(elements); // untouched elements keep their identity
}
