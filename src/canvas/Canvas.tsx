import { useEffect, useRef } from "react";
import rough from "roughjs";
import { useStore } from "../store/useStore";
import { renderScene } from "./renderScene";
import {
  onPointerCancel,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onWheel,
  onDoubleClick,
} from "./pointerHandlers";
import { FONT_NAME } from "../constants";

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
        selectedElementIds: s.selectedElementIds,
        scrollX: s.scrollX,
        scrollY: s.scrollY,
        zoom: s.zoom,
        backgroundColor: s.viewBackgroundColor,
        dpr: window.devicePixelRatio || 1,
        erasingIds: s.erasingIds,
        hiddenElementId:
          s.editingText && !s.editingText.isNew
            ? s.editingText.element.id
            : null,
        showHandles: s.activeTool === "select" && !s.editingText,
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
    // React's onWheel is passive, so preventDefault wouldn't stop browser zoom/scroll.
    canvas.addEventListener("wheel", onWheel, { passive: false });
    const unsubscribe = useStore.subscribe(schedule);
    // canvas text drawn before the font arrives would use the fallback font
    document.fonts.load(`20px ${FONT_NAME}`).then(schedule);

    return () => {
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("wheel", onWheel);
      unsubscribe();
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  const activeTool = useStore((s) => s.activeTool);
  const isPanning = useStore((s) => s.isPanning);
  const isSpaceHeld = useStore((s) => s.isSpaceHeld);
  const cursorClass = isPanning
    ? "cursor-grabbing"
    : activeTool === "hand" || isSpaceHeld
      ? "cursor-grab"
      : activeTool === "select"
        ? "cursor-default"
        : activeTool === "eraser"
          ? "cursor-cell"
          : activeTool === "text"
            ? "cursor-text"
            : "cursor-crosshair";

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={(e) => onPointerDown(e.nativeEvent, e.currentTarget)}
      onPointerMove={(e) => onPointerMove(e.nativeEvent, e.currentTarget)}
      onPointerUp={(e) => onPointerUp(e.nativeEvent, e.currentTarget)}
      onPointerCancel={onPointerCancel}
      // stops the browser's middle-click autoscroll
      onMouseDown={(e) => {
        // stops middle-click autoscroll, and stops the browser stealing focus
        // from the text editor that pointerdown just opened
        if (e.button === 1 || useStore.getState().activeTool === "text") {
          e.preventDefault();
        }
      }}
      onDoubleClick={(e) => onDoubleClick(e.nativeEvent)}
      className={`fixed inset-0 block h-full w-full touch-none ${cursorClass}`}
    />
  );
}
