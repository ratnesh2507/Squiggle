import { getScene } from "../store/scene";

export function saveToDisk() {
  const json = JSON.stringify(getScene());
  const url = URL.createObjectURL(
    new Blob([json], { type: "application/json" }),
  );

  const a = document.createElement("a");
  a.href = url;
  a.download = `squiggle-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
