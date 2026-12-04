import { describe, expect, it } from "vitest";
import { ZOOM_MAX, ZOOM_MIN } from "../constants";
import { clampZoom, screenToWorld, worldToScreen, zoomAtPoint } from "./coords";

const camera = { scrollX: 120, scrollY: -40, zoom: 2.5 };

describe("coords", () => {
  it("screenToWorld and worldToScreen round-trip", () => {
    const [wx, wy] = screenToWorld(333, 444, camera);
    const [sx, sy] = worldToScreen(wx, wy, camera);
    expect(sx).toBeCloseTo(333);
    expect(sy).toBeCloseTo(444);
  });

  it("zoomAtPoint keeps the world point under the cursor fixed", () => {
    const cursor: [number, number] = [500, 300];
    const before = screenToWorld(cursor[0], cursor[1], camera);
    const next = zoomAtPoint(camera, cursor[0], cursor[1], 4);
    const after = screenToWorld(cursor[0], cursor[1], next);
    expect(next.zoom).toBe(4);
    expect(after[0]).toBeCloseTo(before[0]);
    expect(after[1]).toBeCloseTo(before[1]);
  });

  it("clamps zoom", () => {
    expect(clampZoom(1000)).toBe(ZOOM_MAX);
    expect(clampZoom(0)).toBe(ZOOM_MIN);
    expect(zoomAtPoint(camera, 0, 0, 1000).zoom).toBe(ZOOM_MAX);
  });
});
