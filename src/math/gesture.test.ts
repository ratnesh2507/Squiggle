import { describe, expect, it } from "vitest";
import { screenToWorld } from "./coords";
import { pinchCamera } from "./gesture";

const start = { scrollX: 30, scrollY: 10, zoom: 1 };

describe("pinchCamera", () => {
  it("spreading the fingers zooms in around the midpoint", () => {
    const next = pinchCamera(
      start,
      [100, 100],
      [200, 100],
      [50, 100],
      [250, 100],
    );
    expect(next.zoom).toBeCloseTo(2);
    // the world point that was under the old midpoint is under the new one
    const w = screenToWorld(150, 100, start);
    const back = screenToWorld(150, 100, next);
    expect(back[0]).toBeCloseTo(w[0]);
    expect(back[1]).toBeCloseTo(w[1]);
  });

  it("moving both fingers together pans without zooming", () => {
    const next = pinchCamera(
      start,
      [100, 100],
      [200, 100],
      [130, 120],
      [230, 120],
    );
    expect(next.zoom).toBeCloseTo(1);
    expect(next.scrollX).toBeCloseTo(60);
    expect(next.scrollY).toBeCloseTo(30);
  });

  it("clamps zoom and survives fingers on top of each other", () => {
    expect(
      pinchCamera(start, [0, 0], [1, 0], [0, 0], [1000, 0]).zoom,
    ).toBeLessThanOrEqual(30);
    const same = pinchCamera(start, [10, 10], [10, 10], [20, 20], [30, 30]);
    expect(Number.isFinite(same.zoom)).toBe(true);
  });
});
