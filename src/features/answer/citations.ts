import type { Element, ElementContent, Root, RootContent, Text } from "hast";
import type { Citation, CitationMarker } from "../conversation";

/**
 * Citation markers in an answer (`"quote" [2, p. 14]`), resolved to the verified sources they name.
 *
 * `eulen-backend` says where each marker sits in the answer's `content` and which verified citations
 * it names (`MessageResponse.citation_markers`); the client never re-reads the citation grammar. Before
 * the Markdown is parsed, each resolved marker's text is swapped for a sentinel the parser leaves
 * alone; after sanitizing, `rehypeCitations` turns each sentinel into a `sup` element the renderer
 * draws as the citation's control, or back into the marker's own words where a control cannot stand
 * (inside code, a formula or a link). A marker that is not resolved stays the text it was written as.
 */

/** Private-use characters that open and close a sentinel. Nothing a student reads uses them. */
export const MARKER_OPEN = "\uE000";
const OPEN = MARKER_OPEN;
const CLOSE = "\uE001";
const SENTINEL = /\uE000(\d+)\uE001/g;
const STRAY = /[\uE000\uE001]/g;

/** What a marker in the text points at: its words as written, and its sources, in its own order. */
export interface ResolvedMarker {
  label: string;
  citations: readonly Citation[];
}

export interface MarkedContent {
  /** The answer's Markdown, with every resolved marker replaced by its sentinel. */
  text: string;
  /** The resolved markers, by the number their sentinel carries. */
  markers: readonly ResolvedMarker[];
}

/** No markers: one list, so an answer without any keeps the same plugins as it streams. */
const NONE: readonly ResolvedMarker[] = [];

/** A marker's text: one bracket, or a run of them, on one line. */
const MARKER_TEXT = /^\[[^\n]*\]$/;

/**
 * Replaces each marker the backend resolved with a sentinel. A marker whose range is not a bracket in
 * `content`, overlaps another, or names a citation not in `citations` is left as text: a control must
 * never point at a source the answer does not cite. The sentinel characters are first replaced in the
 * content itself (one code unit each, so the backend's offsets still hold), so an answer can never
 * forge a marker.
 */
export function markCitations(
  content: string,
  markers: readonly CitationMarker[],
  citations: readonly Citation[],
): MarkedContent {
  const safe = content.replace(STRAY, "\uFFFD");
  if (markers.length === 0 || citations.length === 0) return { text: safe, markers: NONE };
  const byId = new Map(citations.map((citation) => [citation.id, citation]));
  const resolved: ResolvedMarker[] = [];
  let text = "";
  let cursor = 0;
  for (const marker of [...markers].toSorted((a, b) => a.start - b.start)) {
    if (marker.start < cursor || marker.end > safe.length || marker.end <= marker.start) continue;
    const label = safe.slice(marker.start, marker.end);
    if (!MARKER_TEXT.test(label)) continue;
    const named = marker.citation_ids.map((id) => byId.get(id));
    if (named.some((citation) => citation === undefined)) continue;
    text += `${safe.slice(cursor, marker.start)}${OPEN}${resolved.length}${CLOSE}`;
    resolved.push({ label, citations: named.filter((citation) => citation !== undefined) });
    cursor = marker.end;
  }
  return { text: text + safe.slice(cursor), markers: resolved };
}

/** Elements inside which a marker is shown as the words it was written as. */
const LITERAL = new Set(["code", "pre", "a", "math", "annotation"]);

function restore(value: string, markers: readonly ResolvedMarker[]): string {
  return value.replace(SENTINEL, (whole, index: string) => markers[Number(index)]?.label ?? whole);
}

function split(value: string, markers: readonly ResolvedMarker[]): ElementContent[] {
  const parts: ElementContent[] = [];
  let cursor = 0;
  for (const match of value.matchAll(SENTINEL)) {
    const index = Number(match[1]);
    const marker = markers[index];
    if (marker === undefined) continue;
    if (match.index > cursor) parts.push({ type: "text", value: value.slice(cursor, match.index) });
    parts.push({
      type: "element",
      tagName: "sup",
      properties: { dataCitation: String(index) },
      children: [{ type: "text", value: marker.label }],
    });
    cursor = match.index + match[0].length;
  }
  if (cursor < value.length) parts.push({ type: "text", value: value.slice(cursor) });
  return parts;
}

/** A marker inside an attribute the safe set keeps (a title, an abbreviation) is its own words. */
function restoreProperties(element: Element, markers: readonly ResolvedMarker[]): void {
  for (const [name, value] of Object.entries(element.properties)) {
    if (typeof value === "string" && value.includes(OPEN)) {
      element.properties[name] = restore(value, markers);
    } else if (Array.isArray(value)) {
      element.properties[name] = value.map((item) =>
        typeof item === "string" ? restore(item, markers) : item,
      );
    }
  }
}

function walk(node: Root | Element, markers: readonly ResolvedMarker[], literal: boolean): void {
  const children: (RootContent | ElementContent)[] = [];
  for (const child of node.children) {
    if (child.type === "text") {
      const text: Text = child;
      if (!text.value.includes(OPEN)) children.push(text);
      else if (literal) children.push({ type: "text", value: restore(text.value, markers) });
      else children.push(...split(text.value, markers));
    } else if (child.type === "element") {
      restoreProperties(child, markers);
      walk(child, markers, literal || LITERAL.has(child.tagName));
      children.push(child);
    } else {
      children.push(child);
    }
  }
  // `children` holds what `node` may contain: text and elements came from it, or from its text.
  node.children = children as typeof node.children;
}

/**
 * The rehype plugin: runs after sanitizing, so the elements it adds are its own, never the answer's.
 * Every sentinel ends as a citation or as its marker's words; none reaches the page as is.
 */
export function rehypeCitations(options: { markers: readonly ResolvedMarker[] }) {
  return (tree: Root) => {
    walk(tree, options.markers, false);
  };
}
