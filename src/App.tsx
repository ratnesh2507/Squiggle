import { useEffect } from "react";
import { Canvas } from "./canvas/Canvas";
import { newShapeElement } from "./elements/newElement";
import { useStore } from "./store/useStore";

export default function App() {
  // TEMPORARY: remove once mouse drawing works
  useEffect(() => {
    const s = useStore.getState();
    if (s.elements.length > 0) return; // guards against StrictMode double-run

    const rect = newShapeElement("rectangle", 200, 150);
    rect.width = 220;
    rect.height = 120;
    rect.angle = Math.PI / 12;

    const ellipse = newShapeElement("ellipse", 520, 180);
    ellipse.width = 160;
    ellipse.height = 160;
    ellipse.backgroundColor = "#5c7cfa";

    const diamond = newShapeElement("diamond", 300, 380);
    diamond.width = 180;
    diamond.height = 140;

    s.setElements([rect, ellipse, diamond]);
  }, []);

  return <Canvas />;
}
