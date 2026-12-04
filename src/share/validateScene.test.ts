import { describe, expect, it } from "vitest";
import { SCENE_VERSION } from "../constants";
import { isSafeColor, SceneError, validateScene } from "./validateScene";

const goodRect = {
  id: "a",
  type: "rectangle",
  x: 1,
  y: 2,
  width: 30,
  height: 40,
  angle: 0,
  strokeColor: "#ff0000",
  backgroundColor: "transparent",
  strokeWidth: 2,
  roughness: 1,
  opacity: 100,
  seed: 5,
};
const board = (elements: unknown[], extra: object = {}) => ({
  version: SCENE_VERSION,
  elements,
  ...extra,
});

describe("validateScene", () => {
  it("accepts a good board and fills in defaults", () => {
    const scene = validateScene(board([goodRect]));
    expect(scene.elements).toHaveLength(1);
    expect(scene.elements[0].isDeleted).toBe(false);
    expect(scene.appState.zoom).toBe(1);
  });

  it("rejects things that aren't boards", () => {
    for (const bad of [null, 5, "x", [], {}, { version: "1", elements: [] }]) {
      expect(() => validateScene(bad)).toThrow(SceneError);
    }
    expect(() =>
      validateScene({ version: SCENE_VERSION + 1, elements: [] }),
    ).toThrow(SceneError);
    expect(() => validateScene({ version: 1, elements: "no" })).toThrow(
      SceneError,
    );
  });

  it("drops bad elements but keeps good ones", () => {
    const scene = validateScene(
      board([
        goodRect,
        { ...goodRect, id: "b", x: "nope" },
        { ...goodRect, id: "c", type: "evil" },
      ]),
    );
    expect(scene.elements.map((e) => e.id)).toEqual(["a"]);
  });

  it("refuses a board where nothing can be read", () => {
    expect(() => validateScene(board([{ nonsense: true }]))).toThrow(
      SceneError,
    );
  });

  it("removes duplicate ids and skips deleted elements", () => {
    const scene = validateScene(
      board([goodRect, goodRect, { ...goodRect, id: "z", isDeleted: true }]),
    );
    expect(scene.elements).toHaveLength(1);
  });

  it("clamps absurd values instead of trusting them", () => {
    const scene = validateScene(
      board([{ ...goodRect, x: 1e30, strokeWidth: 9999, opacity: -5 }], {
        appState: { zoom: 1e9 },
      }),
    );
    const el = scene.elements[0];
    expect(el.x).toBeLessThanOrEqual(1e6);
    expect(el.strokeWidth).toBe(20);
    expect(el.opacity).toBe(0);
    expect(scene.appState.zoom).toBe(30);
  });

  it("enforces element and point limits", () => {
    const many = Array.from({ length: 10_001 }, (_, i) => ({
      ...goodRect,
      id: `e${i}`,
    }));
    expect(() => validateScene(board(many))).toThrow(SceneError);

    const stroke = (id: string) => ({
      ...goodRect,
      id,
      type: "freedraw",
      points: Array.from({ length: 10_000 }, (_, i) => [i, i]),
    });
    const strokes = Array.from({ length: 21 }, (_, i) => stroke(`s${i}`)); // 210,000 points
    expect(() => validateScene(board(strokes))).toThrow(SceneError);
  });

  it("never trusts the font", () => {
    const scene = validateScene(
      board([
        {
          ...goodRect,
          type: "text",
          text: "hi",
          fontFamily: "url(evil)",
          fontSize: 20,
        },
      ]),
    );
    const el = scene.elements[0];
    expect(el.type === "text" && el.fontFamily).not.toContain("evil");
  });
});

describe("isSafeColor", () => {
  it("accepts ordinary colors", () => {
    for (const c of [
      "#fff",
      "#e3e3e3",
      "#e3e3e380",
      "transparent",
      "red",
      "rgb(1, 2, 3)",
      "rgba(1,2,3,0.5)",
      "hsl(120, 50%, 50%)",
    ]) {
      expect(isSafeColor(c), c).toBe(true);
    }
  });

  it("rejects everything else", () => {
    for (const c of [
      "url(http://x)",
      "var(--a)",
      "calc(1+2)",
      "#12",
      "#ggg",
      "rgb(1,2)",
      "red; x",
      "",
      5,
      null,
    ]) {
      expect(isSafeColor(c), String(c)).toBe(false);
    }
  });
});
