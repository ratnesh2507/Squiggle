// A bounded port of lz-string's decompressFromEncodedURIComponent.
//
// lz-string's own decoder has no output limit, and LZW output can grow
// quadratically with the input size (a few hundred KB of crafted input can
// expand to gigabytes), so limiting the *compressed* length is not enough.
// This version stops as soon as the decoded text would pass `maxLength`.

const ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-$";

const LOOKUP: Record<string, number> = {};
for (let i = 0; i < ALPHABET.length; i++) LOOKUP[ALPHABET[i]] = i;

export class DecompressedTooLargeError extends Error {}

// Returns null for damaged input, like lz-string does.
// Throws DecompressedTooLargeError when the output would exceed maxLength.
export function decompressEncodedURIComponent(
  input: string,
  maxLength: number,
): string | null {
  if (input === "") return null;
  input = input.replace(/ /g, "+"); // same fix-up lz-string applies

  const RESET = 32; // 5 bits per character
  const length = input.length;
  const next = (index: number) => LOOKUP[input.charAt(index)] ?? 0;

  let val = next(0);
  let position = RESET;
  let index = 1;

  const readBits = (count: number): number => {
    let bits = 0;
    for (let power = 1, max = 2 ** count; power !== max; power <<= 1) {
      const resb = val & position;
      position >>= 1;
      if (position === 0) {
        position = RESET;
        val = next(index++);
      }
      bits |= (resb > 0 ? 1 : 0) * power;
    }
    return bits;
  };

  const dictionary: (string | number)[] = [0, 1, 2];
  let enlargeIn = 4;
  let dictSize = 4;
  let numBits = 3;
  let total = 0;
  const result: string[] = [];

  const push = (s: string) => {
    total += s.length;
    if (total > maxLength) throw new DecompressedTooLargeError();
    result.push(s);
  };

  let c: string;
  switch (readBits(2)) {
    case 0:
      c = String.fromCharCode(readBits(8));
      break;
    case 1:
      c = String.fromCharCode(readBits(16));
      break;
    default:
      return "";
  }
  dictionary[3] = c;
  let w = c;
  push(c);

  for (;;) {
    if (index > length) return "";

    let code = readBits(numBits);
    switch (code) {
      case 0:
        dictionary[dictSize++] = String.fromCharCode(readBits(8));
        code = dictSize - 1;
        enlargeIn--;
        break;
      case 1:
        dictionary[dictSize++] = String.fromCharCode(readBits(16));
        code = dictSize - 1;
        enlargeIn--;
        break;
      case 2:
        return result.join("");
    }

    if (enlargeIn === 0) {
      enlargeIn = 2 ** numBits;
      numBits++;
    }

    let entry: string;
    const known = dictionary[code];
    if (known) {
      entry = known as string;
    } else if (code === dictSize) {
      entry = w + w.charAt(0);
    } else {
      return null;
    }
    push(entry);

    dictionary[dictSize++] = w + entry.charAt(0);
    enlargeIn--;
    w = entry;

    if (enlargeIn === 0) {
      enlargeIn = 2 ** numBits;
      numBits++;
    }
  }
}
