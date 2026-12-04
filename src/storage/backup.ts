import { STORAGE_KEY } from "../constants";
import { validateScene } from "../share/validateScene";
import type { Scene } from "../types";

// The board that was replaced by the last "load from link / open file".
const BACKUP_KEY = `${STORAGE_KEY}:backup`;

export function saveBackup(scene: Scene): void {
  try {
    localStorage.setItem(BACKUP_KEY, JSON.stringify(scene));
  } catch (e) {
    console.warn("Couldn't keep a backup of the previous board:", e);
  }
}

export function readBackup(): Scene | null {
  try {
    const raw = localStorage.getItem(BACKUP_KEY);
    return raw ? validateScene(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}
