import type { Scene } from "../types";
import {
  DecompressedTooLargeError,
  decompressEncodedURIComponent,
} from "./boundedDecompress";
import { SceneError, validateScene } from "./validateScene";

// Two guards against decompression bombs (a tiny link that expands to gigabytes):
// the encoded link length, and, more importantly, the size of the decoded text,
// which is enforced while decoding by boundedDecompress.
const MAX_ENCODED_LENGTH = 400_000;
const MAX_DECODED_LENGTH = 6_000_000;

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
    json = decompressEncodedURIComponent(encoded, MAX_DECODED_LENGTH);
  } catch (e) {
    if (e instanceof DecompressedTooLargeError) {
      throw new SceneError("This link is too large to open.");
    }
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
