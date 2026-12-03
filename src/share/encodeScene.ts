import LZString from "lz-string";
import { SCENE_VERSION } from "../constants";
import type { Scene } from "../types";

// Drop what validateScene re-creates anyway, and round numbers: both shrink the link.
function replacer(key: string, value: unknown) {
  if (key === "isDeleted" || key === "fontFamily") return undefined;
  if (typeof value === "number") return Math.round(value * 1000) / 1000;
  return value;
}

export function encodeScene(scene: Scene): string {
  const slim = {
    version: SCENE_VERSION,
    elements: scene.elements,
    appState: {
      viewBackgroundColor: scene.appState.viewBackgroundColor,
    },
  };
  return LZString.compressToEncodedURIComponent(JSON.stringify(slim, replacer));
}

export function buildShareUrl(scene: Scene): string {
  const base = window.location.origin + window.location.pathname;
  return `${base}#data=${encodeScene(scene)}`;
}
