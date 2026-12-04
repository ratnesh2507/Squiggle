import { describe, expect, it } from "vitest";
import { rect } from "../testUtils";
import { getElementAtPosition, hitTestElement } from "./hitTest";

describe("hitTestElement", () => {
  it("unfilled rectangle: hits the outline, not the inside", () => {
    const r = rect(); // x 100..300, y 50..150
    expect(hitTestElement(r, [100, 100], 1)).toBe(true); // on the left edge
    expect(hitTestElement(r, [200, 100], 1)).toBe(false); // empty middle
    expect(hitTestElement(r, [500, 500], 1)).toBe(false);
  });

  it("filled rectangle: hits anywhere inside", () => {
    const r = rect({ backgroundColor: "#f00" });
    expect(hitTestElement(r, [200, 100], 1)).toBe(true);
  });

  it("rotated rectangle: tests in the rotated frame", () => {
    // 200x100 rotated 90deg about its center (200, 100): now 100 wide, 200 tall
    const r = rect({ backgroundColor: "#f00", angle: Math.PI / 2 });
    expect(hitTestElement(r, [200, 10], 1)).toBe(true); // inside the tall rotated shape
    expect(hitTestElement(r, [110, 100], 1)).toBe(false); // inside the OLD box, outside the new
  });

  it("deleted elements are never hit, and the top-most one wins", () => {
    const below = rect({ id: "a", backgroundColor: "#f00" });
    const above = rect({ id: "b", backgroundColor: "#0f0" });
    expect(
      hitTestElement(
        rect({ isDeleted: true, backgroundColor: "#f00" }),
        [200, 100],
        1,
      ),
    ).toBe(false);
    expect(getElementAtPosition([below, above], [200, 100], 1)?.id).toBe("b");
  });

  it("the hit margin is in screen pixels, so it shrinks in world units when zoomed in", () => {
    const r = rect();
    expect(hitTestElement(r, [95, 100], 1)).toBe(true); // 5 world units off, threshold 6
    expect(hitTestElement(r, [95, 100], 4)).toBe(false); // threshold 1.5
  });
});
