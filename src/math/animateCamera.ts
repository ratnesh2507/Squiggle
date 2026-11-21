import { useStore } from "../store/useStore";
import type { Camera } from "../types";

let rafId = 0;

export function cancelCameraAnimation() {
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
}

const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export function animateCameraTo(target: Camera, duration = 450) {
  cancelCameraAnimation();

  const from = useStore.getState();
  const start = {
    scrollX: from.scrollX,
    scrollY: from.scrollY,
    zoom: from.zoom,
  };

  // respect the OS "reduce motion" setting: jump instead of glide
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    from.setCamera(target);
    return;
  }

  const startTime = performance.now();

  const step = (now: number) => {
    const t = Math.min(1, (now - startTime) / duration);
    const k = easeInOutCubic(t);
    useStore.getState().setCamera({
      scrollX: start.scrollX + (target.scrollX - start.scrollX) * k,
      scrollY: start.scrollY + (target.scrollY - start.scrollY) * k,
      zoom: start.zoom + (target.zoom - start.zoom) * k,
    });
    rafId = t < 1 ? requestAnimationFrame(step) : 0;
  };

  rafId = requestAnimationFrame(step);
}
