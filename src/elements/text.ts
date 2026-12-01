import { FONT_FAMILY, TEXT_LINE_HEIGHT } from "../constants";

let ctx: CanvasRenderingContext2D | null = null;

export function measureText(
  text: string,
  fontSize: number,
  fontFamily: string = FONT_FAMILY,
) {
  ctx ??= document.createElement("canvas").getContext("2d")!;
  ctx.font = `${fontSize}px ${fontFamily}`;

  const lines = text.split("\n");
  let width = 0;
  for (const line of lines)
    width = Math.max(width, ctx.measureText(line).width);

  return { width, height: lines.length * fontSize * TEXT_LINE_HEIGHT };
}
