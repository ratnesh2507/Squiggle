import { STORAGE_KEY } from "../constants";
import { validateScene } from "../share/validateScene";
import type { Scene } from "../types";

export function saveScene(scene: Scene): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(scene));
  } catch (e) {
    // quota exceeded, or storage disabled (private mode)
    console.warn("Autosave failed:", e);
  }
}

export function loadSavedScene(): Scene | null {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return validateScene(JSON.parse(raw));
  } catch (e) {
    console.warn("Saved board could not be read, keeping a backup copy.", e);
    try {
      if (raw) localStorage.setItem(`${STORAGE_KEY}:corrupt`, raw);
    } catch {
      /* nothing more we can do */
    }
    return null;
  }
}
