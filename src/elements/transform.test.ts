import { describe, expect, it, vi } from "vitest";
import { MIN_ELEMENT_SIZE } from "../constants";
import {
  getElementBounds,
  rotatePoint,
  getElementCenter,
} from "../math/geometry";
import { rect } from "../testUtils";
import type { FreeDrawElement, LinearElement, Point } from "../types";
// measuring text needs a canvas; a fixed-width stand-in is enough here
vi.mock("./text", () => ({
  measureText: (text: string, fontSize: number) => ({
    width: text.length * fontSize * 0.5,
    height: fontSize * 1.25,
  }),
}));

import { getRotatedAngle, moveLinearPoint, resizeElement } from "./transform";

// world position of the shape's corner (nw, ne, se, sw) after rotation
function corner(
  el: ReturnType<typeof rect>,
  which: "nw" | "ne" | "se" | "sw",
): Point {
  const b = getElementBounds(el);
  const p: Point = [
    which.includes("w") ? b.minX : b.maxX,
    which.includes("n") ? b.minY : b.maxY,
  ];
  return rotatePoint(p, getElementCenter(el), el.angle);
}

describe("resizeElement", () => {
  it("unrotated: dragging se moves only the se corner", () => {
    const start = rect();
    const out = resizeElement(start, "se", [400, 250], [0, 0], false);
    expect(out).toMatchObject({ x: 100, y: 50, width: 300, height: 200 });
  });

  it("rotated: the opposite corner stays fixed in world space", () => {
    const start = rect({ angle: 0.7 });
    const pinned = corner(start, "nw");
    // pointer far out along the rotated se direction
    const pointer = rotatePoint(
      [420, 260],
      getElementCenter(start),
      start.angle,
    );
    const out = resizeElement(start, "se", pointer, [0, 0], false);
    const after = corner(out, "nw");
    expect(after[0]).toBeCloseTo(pinned[0], 6);
    expect(after[1]).toBeCloseTo(pinned[1], 6);
    expect(out.width).toBeGreaterThan(start.width);
  });

  it("keeps the opposite edge fixed for edge handles too", () => {
    const start = rect({ angle: -1.2 });
    const pinned = [corner(start, "ne"), corner(start, "se")];
    const pointer = rotatePoint(
      [40, 100],
      getElementCenter(start),
      start.angle,
    );
    const out = resizeElement(start, "w", pointer, [0, 0], false);
    // the east edge's corners don't move
    expect(corner(out, "ne")[0]).toBeCloseTo(pinned[0][0], 6);
    expect(corner(out, "ne")[1]).toBeCloseTo(pinned[0][1], 6);
    expect(corner(out, "se")[0]).toBeCloseTo(pinned[1][0], 6);
    expect(corner(out, "se")[1]).toBeCloseTo(pinned[1][1], 6);
  });

  it("dragging past the opposite edge flips the shape over it", () => {
    const start = rect(); // x 100..300
    const out = resizeElement(start, "e", [40, 100], [0, 0], false);
    expect(out.x).toBe(40);
    expect(out.width).toBe(60); // pinned west edge at 100, pointer at 40
    expect(out.x + out.width).toBe(100);
  });

  it("never gets smaller than the minimum size", () => {
    const out = resizeElement(rect(), "e", [100.5, 100], [0, 0], false);
    expect(out.width).toBe(MIN_ELEMENT_SIZE);
  });

  it("mirrors a stroke's points when it is flipped", () => {
    const stroke: FreeDrawElement = {
      ...(rect() as object),
      type: "freedraw",
      x: 0,
      y: 0,
      width: 100,
      height: 50,
      points: [
        [0, 0],
        [100, 50],
      ],
    } as FreeDrawElement;
    // drag the east edge to x = -100: flips horizontally and doubles the width
    const out = resizeElement(
      stroke,
      "e",
      [-100, 25],
      [0, 0],
      false,
    ) as FreeDrawElement;
    const abs = out.points.map(([px, py]) => [out.x + px, out.y + py]);
    // originally (0,0) -> (100,50). Mirrored over x = 0 and stretched: start at x=0, end at x=-100.
    expect(abs[0][0]).toBeCloseTo(0);
    expect(abs[1][0]).toBeCloseTo(-100);
    expect(abs[1][1]).toBeCloseTo(50);
  });

  it("text never flips (it would mirror the letters)", () => {
    const text = {
      ...rect(),
      type: "text",
      text: "hi",
      fontSize: 28,
      fontFamily: "x",
      width: 60,
      height: 35,
    } as never;
    const out = resizeElement(text, "se", [-500, -500], [0, 0], false);
    expect(out.width).toBeGreaterThan(0);
    expect(out.x).toBe(100); // anchored at the nw corner
  });
});

describe("getRotatedAngle", () => {
  it("rotates by the pointer's angle change and snaps with Shift", () => {
    const a = getRotatedAngle(0, [0, 0], [10, 0], [0, 10], false);
    expect(a).toBeCloseTo(Math.PI / 2);
    const snapped = getRotatedAngle(0, [0, 0], [10, 0], [10, 1], true);
    expect(snapped).toBeCloseTo(0);
  });
});

describe("moveLinearPoint", () => {
  const line = {
    ...rect(),
    type: "line",
    x: 0,
    y: 0,
    points: [
      [0, 0],
      [100, 0],
    ],
  } as LinearElement;

  it("moves one end and keeps the other", () => {
    const out = moveLinearPoint(line, 1, [50, 50], false)!;
    expect(out.x).toBe(0);
    expect(out.points[1]).toEqual([50, 50]);
  });

  it("refuses to collapse to a point", () => {
    expect(moveLinearPoint(line, 1, [1, 0], false)).toBeNull();
  });
});
