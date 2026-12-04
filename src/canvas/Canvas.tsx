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
      try {
        paint();
      } catch (e) {
        // never let one failed frame stop the next one from being scheduled
        console.error("Drawing failed", e);
      }
    };

    const paint = () => {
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

    // Moving the window to a screen with another pixel ratio doesn't fire "resize".
    // A resolution media query only matches one ratio, so re-arm it after each change.
    let dprQuery: MediaQueryList | null = null;
    const watchPixelRatio = () => {
      dprQuery?.removeEventListener("change", onPixelRatioChange);
      dprQuery = window.matchMedia?.(
        `(resolution: ${window.devicePixelRatio || 1}dppx)`,
      );
      dprQuery?.addEventListener("change", onPixelRatioChange);
    };
    const onPixelRatioChange = () => {
      resize();
      watchPixelRatio();
    };
    watchPixelRatio();

    // React's onWheel is passive, so preventDefault wouldn't stop browser zoom/scroll.
    canvas.addEventListener("wheel", onWheel, { passive: false });
    const unsubscribe = useStore.subscribe(schedule);
    // canvas text drawn before the font arrives would use the fallback font
    document.fonts
      .load(`20px ${FONT_NAME}`)
      .then(schedule)
      .catch(() => {
        /* keep the fallback font; nothing to redraw */
      });

    return () => {
      window.removeEventListener("resize", resize);
      dprQuery?.removeEventListener("change", onPixelRatioChange);
      canvas.removeEventListener("wheel", onWheel);
      unsubscribe();
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  const activeTool = useStore((s) => s.activeTool);
  const isPanning = useStore((s) => s.isPanning);
  const isSpaceHeld = useStore((s) => s.isSpaceHeld);

  // Hover cursors are set inline by the pointer handlers and would beat the CSS
  // class, so clear them when the tool changes (e.g. via the keyboard).
  useEffect(() => {
    if (canvasRef.current) canvasRef.current.style.cursor = "";
  }, [activeTool, isSpaceHeld]);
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
      onPointerCancel={(e) => onPointerCancel(e.nativeEvent)}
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
