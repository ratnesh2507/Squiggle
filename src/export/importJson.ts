import { SceneError, validateScene } from "../share/validateScene";
import { requestLoad } from "../share/sharedLink";

const MAX_FILE_BYTES = 20 * 1024 * 1024;

export function openFromDisk() {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".json,application/json";

  input.onchange = async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      if (file.size > MAX_FILE_BYTES)
        throw new SceneError("That file is too large.");

      let data: unknown;
      try {
        data = JSON.parse(await file.text());
      } catch {
        throw new SceneError("That file isn't valid JSON.");
      }
      const scene = validateScene(data);

      requestLoad(scene, "file");
    } catch (e) {
      window.alert(
        e instanceof SceneError ? e.message : "Couldn't open that file.",
      );
    }
  };

  input.click();
}
