import { useEffect, useRef } from "react";
import rough from "roughjs";
import { useStore } from "../store/useStore";
import { renderScene } from "./renderScene";

export function Canvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const rc = rough.canvas(canvas);
    let frame = 0;

    const draw = () => {
      frame = 0;
      const s = useStore.getState();
      renderScene({
        canvas,
        rc,
        elements: s.elements,
        draggingElement: s.draggingElement,
        scrollX: s.scrollX,
        scrollY: s.scrollY,
        zoom: s.zoom,
        backgroundColor: s.viewBackgroundColor,
        dpr: window.devicePixelRatio || 1,
      });
    };

    // coalesce many state changes into one redraw per frame
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      schedule();
    };

    resize();
    window.addEventListener("resize", resize);
    const unsubscribe = useStore.subscribe(schedule);

    return () => {
      window.removeEventListener("resize", resize);
      unsubscribe();
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <canvas ref={canvasRef} className="fixed inset-0 w-full h-full block" />
  );
}
