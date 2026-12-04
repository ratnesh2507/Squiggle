import { LocateFixed } from "lucide-react";
import { useEffect, useState } from "react";
import {
  getCameraCenteredOn,
  getLastVisibleElement,
  isContentOffscreen,
} from "../math/viewport";
import { animateCameraTo } from "../store/animateCamera";
import { useStore } from "../store/useStore";

export function ScrollBackButton() {
  const elements = useStore((s) => s.elements);
  const draggingElement = useStore((s) => s.draggingElement);
  const scrollX = useStore((s) => s.scrollX);
  const scrollY = useStore((s) => s.scrollY);
  const zoom = useStore((s) => s.zoom);

  // re-evaluate when the window is resized
  const [size, setSize] = useState({
    w: window.innerWidth,
    h: window.innerHeight,
  });
  useEffect(() => {
    const onResize = () =>
      setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // never show while a shape is being drawn
  if (draggingElement) return null;

  const camera = { scrollX, scrollY, zoom };
  if (!isContentOffscreen(elements, camera, size.w, size.h)) return null;

  const onClick = () => {
    const s = useStore.getState();
    const last = getLastVisibleElement(s.elements);
    if (!last) return;
    animateCameraTo(
      getCameraCenteredOn(
        last,
        { scrollX: s.scrollX, scrollY: s.scrollY, zoom: s.zoom },
        window.innerWidth,
        window.innerHeight,
      ),
    );
  };

  return (
    <button
      onClick={onClick}
      className="fixed bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-xl bg-neutral-800/90 px-4 py-2 text-sm text-neutral-200 shadow-lg backdrop-blur hover:bg-neutral-700/90"
    >
      <LocateFixed size={16} />
      Scroll back to content
    </button>
  );
}
