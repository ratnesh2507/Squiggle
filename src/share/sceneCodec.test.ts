import LZString from "lz-string";
import { describe, expect, it } from "vitest";
import { SCENE_VERSION } from "../constants";
import { rect } from "../testUtils";
import type { Scene } from "../types";
import {
  DecompressedTooLargeError,
  decompressEncodedURIComponent,
} from "./boundedDecompress";
import { decodeScene } from "./decodeScene";
import { encodeScene } from "./encodeScene";
import { SceneError } from "./validateScene";

const scene: Scene = {
  version: SCENE_VERSION,
  elements: [
    rect({ id: "a", backgroundColor: "#ff0" }),
    {
      ...rect({ id: "t" }),
      type: "text",
      text: "héllo ✏️\nworld",
      fontSize: 28,
      fontFamily: "x",
    } as never,
  ],
  appState: { scrollX: 5, scrollY: 6, zoom: 2, viewBackgroundColor: "#121212" },
};

describe("encodeScene / decodeScene", () => {
  it("round-trips a board (the camera is intentionally not shared)", () => {
    const out = decodeScene(encodeScene(scene));
    expect(out.elements.map((e) => e.id)).toEqual(["a", "t"]);
    expect(out.elements[0]).toMatchObject({
      x: 100,
      width: 200,
      backgroundColor: "#ff0",
    });
    const text = out.elements[1];
    expect(text.type === "text" && text.text).toBe("héllo ✏️\nworld");
    expect(out.appState.viewBackgroundColor).toBe("#121212");
  });

  it("copes with a link a chat app percent-encoded", () => {
    const enc = encodeScene(scene).replace(/\+/g, "%2B");
    expect(decodeScene(enc).elements).toHaveLength(2);
  });

  it("rejects damaged and oversized links with a friendly error", () => {
    expect(() => decodeScene("not a real link!!")).toThrow(SceneError);
    expect(() => decodeScene(encodeScene(scene).slice(0, 20))).toThrow(
      SceneError,
    );
    expect(() => decodeScene("A".repeat(400_001))).toThrow(SceneError);
  });
});

describe("decompressEncodedURIComponent", () => {
  it("matches lz-string on ordinary input", () => {
    for (const text of [
      "",
      "a",
      "hello hello hello",
      JSON.stringify(scene),
      "🙂".repeat(50),
      "x".repeat(5000),
    ]) {
      const packed = LZString.compressToEncodedURIComponent(text);
      expect(decompressEncodedURIComponent(packed, 1_000_000)).toBe(
        LZString.decompressFromEncodedURIComponent(packed),
      );
    }
  });

  it("stops once the output passes the cap, however small the input", () => {
    // a long run of one character packs into a tiny string
    const bomb = LZString.compressToEncodedURIComponent("a".repeat(300_000));
    expect(bomb.length).toBeLessThan(5_000);
    expect(() => decompressEncodedURIComponent(bomb, 10_000)).toThrow(
      DecompressedTooLargeError,
    );
    // and the same input is fine when the cap allows it
    expect(decompressEncodedURIComponent(bomb, 300_000)).toHaveLength(300_000);
  });

  it("never throws anything but the size error on garbage", () => {
    for (const junk of ["!!!", "AAAA", "zzzzzzzz", "B", "-$-$-$", "Zm9vYmFy"]) {
      let out: string | null | undefined;
      expect(() => {
        out = decompressEncodedURIComponent(junk, 1_000_000);
      }).not.toThrow();
      expect(out === null || typeof out === "string").toBe(true);
    }
  });
});
