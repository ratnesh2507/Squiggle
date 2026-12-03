import LZString from "lz-string";
import type { Scene } from "../types";
import { SceneError, validateScene } from "./validateScene";

// Guards against decompression bombs: a tiny link that expands to gigabytes.
const MAX_ENCODED_LENGTH = 1_000_000;

const BROKEN =
  "This link looks cut off or damaged. Ask the sender to share it again.";

export function decodeScene(encoded: string): Scene {
  if (encoded.length > MAX_ENCODED_LENGTH) {
    throw new SceneError("This link is too large to open.");
  }

  // lz-string's alphabet never contains "%", so one means a chat app percent-encoded the link
  if (encoded.includes("%")) {
    try {
      encoded = decodeURIComponent(encoded);
    } catch {
      throw new SceneError(BROKEN);
    }
  }

  let json: string | null = null;
  try {
    json = LZString.decompressFromEncodedURIComponent(encoded);
  } catch {
    /* handled below */
  }
  if (!json) throw new SceneError(BROKEN);

  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new SceneError(BROKEN);
  }
  return validateScene(data);
}
