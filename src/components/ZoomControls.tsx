import { Minus, Plus } from "lucide-react";
import { ZOOM_STEP } from "../constants";
import { zoomAtPoint } from "../math/coords";
import { cancelCameraAnimation } from "../math/animateCamera";
import { useStore } from "../store/useStore";

// zoom around the center of the viewport (the wheel zooms around the cursor instead)
function zoomTo(newZoom: number) {
  cancelCameraAnimation();
  const s = useStore.getState();
  s.setCamera(
    zoomAtPoint(s, window.innerWidth / 2, window.innerHeight / 2, newZoom),
  );
}

export function ZoomControls() {
  const zoom = useStore((s) => s.zoom);

  const btn =
    "flex h-9 w-9 items-center justify-center rounded-lg text-neutral-300 hover:bg-white/10";

  return (
    <div className="fixed bottom-4 left-4 z-10 flex items-center gap-1 rounded-xl bg-neutral-800/90 p-1 shadow-lg backdrop-blur">
      <button
        className={btn}
        aria-label="Zoom out"
        onClick={() => zoomTo(useStore.getState().zoom / ZOOM_STEP)}
      >
        <Minus size={16} />
      </button>
      <button
        className="h-9 min-w-14 rounded-lg px-2 text-sm text-neutral-300 hover:bg-white/10"
        title="Reset zoom to 100%"
        onClick={() => zoomTo(1)}
      >
        {Math.round(zoom * 100)}%
      </button>
      <button
        className={btn}
        aria-label="Zoom in"
        onClick={() => zoomTo(useStore.getState().zoom * ZOOM_STEP)}
      >
        <Plus size={16} />
      </button>
    </div>
  );
}
