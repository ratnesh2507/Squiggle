import { describe, expect, it } from "vitest";
import type { Point } from "../types";
import { decimatePoints } from "./freedraw";

describe("decimatePoints", () => {
  const wiggle: Point[] = Array.from({ length: 5000 }, (_, i) => [
    i / 10,
    Math.sin(i / 20) * 50,
  ]);

  it("leaves short strokes alone", () => {
    const few = wiggle.slice(0, 50);
    expect(decimatePoints(few, 300)).toBe(few);
  });
  it("shrinks long strokes but keeps the exact bounds and end points", () => {
    const out = decimatePoints(wiggle, 300);
    expect(out.length).toBeLessThan(400);
    expect(out[0]).toBe(wiggle[0]);
    expect(out[out.length - 1]).toBe(wiggle[wiggle.length - 1]);
    const ext = (pts: Point[], k: 0 | 1) => [
      Math.min(...pts.map((p) => p[k])),
      Math.max(...pts.map((p) => p[k])),
    ];
    expect(ext(out, 0)).toEqual(ext(wiggle, 0));
    expect(ext(out, 1)).toEqual(ext(wiggle, 1));
  });
});
