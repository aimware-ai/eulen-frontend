import type { ScrollPath, Box } from "./path";
import {
  type Note,
  type NumeralScript,
  brace,
  noteStart,
  numeral,
  numeralWidth,
  ring,
  underlines,
} from "./notes";

/*
 * Where the student's marks go (docs/design/42-site-scroll-path.md §5), measured from Moments' windows
 * in the scope's own pixels. A mark whose part is missing, or has no room, is simply left out: the
 * windows read the same without it.
 */

/** The marked words in a window: its `data-mark` attribute names them, within its text. */
export const MARK_ATTRIBUTE = "data-mark";

/** How much further the reading position goes while a mark is drawn. */
const SPAN = 140;

type Measure = (node: Element) => Box;

/**
 * Whether a box is in sight inside its window: above the window's foot, and clear of the deeper half
 * of the fade a conversation runs into there (moments.css, 4.5rem), so a mark never lands on words cut
 * off or faded away below.
 */
function inSight(box: Box, frame: Box, foot: number): boolean {
  return box.y >= frame.y && box.y + box.height <= frame.y + frame.height - foot;
}

function windowOf(scope: Element, moment: string): Element | null {
  return scope.querySelector(`.moment-window[data-moment="${moment}"]`);
}

/** The box of the words inside `root` that its `data-mark` names, one per line they run across. */
function markedRuns(root: Element, base: DOMRect): Box[] {
  const words = root.getAttribute(MARK_ATTRIBUTE);
  if (words === null || words === "") return [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const text = node.textContent ?? "";
    const at = text.indexOf(words);
    if (at < 0) continue;
    const range = document.createRange();
    range.setStart(node, at);
    range.setEnd(node, at + words.length);
    // One box per line: a browser may report a line's run in pieces.
    const lines = new Map<number, Box>();
    for (const rect of range.getClientRects()) {
      if (rect.width < 1) continue;
      const key = Math.round(rect.bottom);
      const known = lines.get(key);
      const x = rect.left - base.left;
      const y = rect.top - base.top;
      if (known === undefined) {
        lines.set(key, { x, y, width: rect.width, height: rect.height });
      } else {
        const end = Math.max(known.x + known.width, x + rect.width);
        known.x = Math.min(known.x, x);
        known.width = end - known.x;
      }
    }
    return [...lines.values()];
  }
  return [];
}

/**
 * An element's box from layout alone, ignoring any transform on the way: the draft's answer is
 * measured while it still waits, a little lower, to rise into place.
 */
function laidOut(node: HTMLElement, frame: HTMLElement, measure: Measure): Box | null {
  let x = 0;
  let y = 0;
  let at: Element | null = node;
  while (at instanceof HTMLElement && at !== frame) {
    x += at.offsetLeft;
    y += at.offsetTop;
    at = at.offsetParent;
  }
  if (at !== frame) return null;
  const origin = measure(frame);
  return { x: origin.x + x, y: origin.y + y, width: node.offsetWidth, height: node.offsetHeight };
}

export function measureNotes(
  scope: HTMLElement,
  measure: Measure,
  path: ScrollPath,
  ltr: boolean,
): Note[] {
  const base = scope.getBoundingClientRect();
  const forward: 1 | -1 = ltr ? 1 : -1;
  const notes: Note[] = [];
  const add = (strokes: Note["strokes"], top: number) => {
    notes.push({ strokes, start: noteStart(path.line, path.keys, top), span: SPAN });
  };

  // The night before an exam: "Got it", ringed.
  const got = windowOf(scope, "exam")?.querySelector(".moment-study-controls > :last-child");
  if (got) {
    const box = measure(got);
    add(ring(box, 71), box.y - 10);
  }

  // A passage that won't make sense: its key words, underlined twice.
  const passage = windowOf(scope, "passage")?.querySelector(`[${MARK_ATTRIBUTE}]`);
  if (passage) {
    const runs = markedRuns(passage, base);
    if (runs.length > 0) add(underlines(runs, forward, 72), runs[0]!.y);
  }

  // An assignment due tomorrow: its third note, numbered by hand in the margin before its bullet.
  const assignment = windowOf(scope, "assignment");
  const stage = assignment?.querySelector<HTMLElement>(".moment-window-stage");
  const third = assignment?.querySelectorAll<HTMLElement>(".moment-reveal li")[2];
  if (stage && third) {
    const item = laidOut(third, stage, measure);
    const frame = measure(stage);
    const fade = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) * 2.25;
    if (item !== null && inSight({ ...item, height: 24 }, frame, fade)) {
      const script: NumeralScript = third.closest(":lang(ar)") === null ? "latin" : "arabic";
      const lineHeight = Number.parseFloat(getComputedStyle(third).lineHeight) || 22;
      const height = Math.min(18, lineHeight * 0.8);
      const width = numeralWidth(height, script);
      // Clear of the bullet, which sits about 1.2em before the item, but never past the window's edge.
      const gap = 20;
      const end = ltr
        ? Math.max(item.x - gap, frame.x + 5 + width)
        : Math.min(item.x + item.width + gap, frame.x + frame.width - 5 - width);
      const top = item.y + (lineHeight - height) / 2;
      add(numeral(end, top, height, script, forward, 73), top);
    }
  }

  // Five courses, one week: the results from one course, joined by a brace beside their courses.
  const courses = windowOf(scope, "courses");
  const library = courses?.querySelector(".moment-window-stage");
  if (courses && library) {
    const pills = [...courses.querySelectorAll(".moment-library-course")];
    const same = pills.filter(
      (pill) => pills.filter((other) => other.textContent === pill.textContent).length > 1,
    );
    if (same.length > 1) {
      const first = measure(same[0]!);
      const last = measure(same[same.length - 1]!);
      const frame = measure(library);
      const x = ltr
        ? Math.max(first.x + first.width, last.x + last.width) + 6
        : Math.min(first.x, last.x) - 6;
      const room = ltr ? frame.x + frame.width - x : x - frame.x;
      if (room >= 12 && inSight({ ...first, height: last.y + last.height - first.y }, frame, 8))
        add(brace(x, first.y - 2, last.y + last.height + 2, forward, 74), first.y);
    }
  }

  return notes;
}
