import { STORAGE_KEY } from "../constants";
import { validateScene } from "../share/validateScene";
import type { Scene } from "../types";

// The exact text this tab last wrote or read. If storage holds anything else,
// another tab wrote it.
let lastRaw: string | null = null;

export function saveScene(scene: Scene): void {
  try {
    const raw = JSON.stringify(scene);
    localStorage.setItem(STORAGE_KEY, raw);
    lastRaw = raw;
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
    const scene = validateScene(JSON.parse(raw));
    lastRaw = raw;
    return scene;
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

// If another tab saved a newer board since this tab last saved or loaded,
// returns it (once). Otherwise null.
export function takeSceneFromOtherTab(): Scene | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw || raw === lastRaw) return null;
    const scene = validateScene(JSON.parse(raw));
    lastRaw = raw;
    return scene;
  } catch {
    return null;
  }
}
