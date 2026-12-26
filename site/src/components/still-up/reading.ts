import type { Point } from "./rig";

/** Where a page's words fall on the screen: its lines, and which of them a passage is on. */

export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Rectangles on the same line of text, joined; a line's boxes share most of their height. */
export function linesOf(boxes: readonly Box[]): Box[] {
  const lines: Box[] = [];
  for (const box of [...boxes].toSorted((a, b) => a.top - b.top)) {
    if (box.right - box.left < 1) continue;
    const line = lines.at(-1);
    const middle = (box.top + box.bottom) / 2;
    if (line !== undefined && middle < line.bottom && middle > line.top) {
      line.left = Math.min(line.left, box.left);
      line.right = Math.max(line.right, box.right);
      line.top = Math.min(line.top, box.top);
      line.bottom = Math.max(line.bottom, box.bottom);
    } else {
      lines.push({ left: box.left, right: box.right, top: box.top, bottom: box.bottom });
    }
  }
  return lines;
}

/** The boxes an element's text takes on the screen, one for each line it runs over. */
export function textBoxes(element: Element): Box[] {
  const range = document.createRange();
  range.selectNodeContents(element);
  return linesOf([...range.getClientRects()]);
}

/** The first and last of `lines` (counted from 1) that a passage's boxes are on. */
export function lineSpan(
  lines: readonly Box[],
  passage: readonly Box[],
): { from: number; to: number } | null {
  const first = passage[0];
  const last = passage.at(-1);
  if (first === undefined || last === undefined) return null;
  const at = (box: Box) => {
    const middle = (box.top + box.bottom) / 2;
    return lines.findIndex((line) => middle >= line.top && middle <= line.bottom) + 1;
  };
  const from = at(first);
  const to = at(last);
  return from === 0 || to === 0 ? null : { from, to };
}

/** The point a reader's eyes are on, `t` (0 to 1) of the way through lines read one after another. */
export function readingPoint(lines: readonly Box[], t: number, rtl: boolean): Point | null {
  if (lines.length === 0) return null;
  const at = Math.min(0.9999, Math.max(0, t)) * lines.length;
  const line = lines[Math.floor(at)]!;
  const along = at - Math.floor(at);
  const x = rtl
    ? line.right - along * (line.right - line.left)
    : line.left + along * (line.right - line.left);
  return { x, y: (line.top + line.bottom) / 2 };
}
