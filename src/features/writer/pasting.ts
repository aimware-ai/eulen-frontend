import { AstPlugin, type Descendant, HtmlPlugin, TextApi } from "platejs";
import { toPlatePlugin } from "platejs/react";
import { z } from "../../lib/api/zod";
import { inertDocument } from "../../lib/security/trusted-types";
import { citationSchema, entrySchema, otherSchema, runSchema } from "./content";
import { isLinkAddress } from "./commands";

/**
 * The editor's tree as a copy carries it, each piece in the shape the editor and a save read. Anything
 * can be put on a clipboard, so what is not in it is refused, and what is beside it (a block's id) left.
 */
const text = z.object({
  text: z.string(),
  bold: z.boolean().optional(),
  italic: z.boolean().optional(),
  citation: citationSchema.optional(),
});
const texts = z.array(text).min(1);
/** What a reference says, whose links are held to what a link in the text is. */
const referenceRuns = z
  .array(runSchema.refine(({ link }) => link == null || isLinkAddress(link)))
  .min(1);
const inline = z.union([
  text,
  z.object({ type: z.literal("a"), url: z.string().refine(isLinkAddress), children: texts }),
  z.object({
    type: z.literal("formula"),
    run: runSchema.refine((run) => run.math === true),
    children: texts,
  }),
  z
    .object({
      type: z.literal("reference"),
      reference: z.uuid(),
      runs: referenceRuns,
      style: z.string().optional(),
      children: texts,
    })
    .refine(({ reference, runs }) => runs.every((run) => run.reference === reference)),
]);
const inlines = z.array(inline).min(1);
const item = z.object({ type: z.literal("li"), children: inlines });
const cell = z.object({ type: z.literal("td"), children: inlines });
const row = z.object({ type: z.literal("tr"), children: z.array(cell).min(1) });
const fragmentSchema = z
  .array(
    z.union([
      z.object({ type: z.literal("p"), children: inlines }),
      z.object({ type: z.enum(["h1", "h2", "h3"]), children: texts }),
      z.object({
        type: z.enum(["ul", "ol"]),
        start: z.number().int().nonnegative().optional(),
        children: z.array(item).min(1),
      }),
      z.object({
        type: z.literal("table"),
        header: z.boolean(),
        children: z.array(row).min(1),
      }),
      z.object({
        type: z.literal("code"),
        language: z.string().optional(),
        children: texts,
      }),
      z.object({ type: z.literal("math"), tex: z.string(), children: texts }),
      z.object({
        type: z.literal("diagram"),
        format: z.string(),
        spec: z.string(),
        children: texts,
      }),
      z.object({
        type: z.literal("bibliography"),
        entries: z.array(entrySchema.extend({ runs: referenceRuns })),
        style: z.string().optional(),
        children: texts,
      }),
      z.object({ type: z.literal("other"), block: otherSchema, children: texts }),
      item,
      row,
      cell,
      inline,
    ]),
  )
  .min(1);

/** The fragment written in `encoded` as slate-dom writes it, or `undefined` if it is not one of ours. */
function fragmentIn(encoded: string): Descendant[] | undefined {
  try {
    const read: unknown = JSON.parse(decodeURIComponent(atob(encoded)));
    return fragmentSchema.safeParse(read).data;
  } catch {
    return undefined;
  }
}

/** Every object the editor draws whole (`isVoid` in `schema.tsx`): the page shows more than its text. */
const OBJECTS = new Set(["formula", "reference", "diagram", "math", "bibliography", "other"]);

/** The words the student typed in `nodes`, and how many objects stand among them. */
function heldIn(nodes: readonly Descendant[]): { words: string; objects: number } {
  let words = "";
  let objects = 0;
  for (const node of nodes) {
    if (TextApi.isText(node)) words += node.text;
    else if (OBJECTS.has(node.type)) objects += 1;
    else {
      const held = heldIn(node.children);
      words += held.words;
      objects += held.objects;
    }
  }
  return { words, objects };
}

/** `words` without their spaces, which a browser may change in HTML, and the editor's unseen ones. */
const unspaced = (words: string) => words.replace(/[\s\u200B\uFEFF]/g, "");

/**
 * The fragment copied HTML carries (slate-dom's `data-slate-fragment`), where the HTML still says what it
 * does. Another page's editor keeps the mark on text pasted there, and a copy from it also holds what was
 * written, changed or deleted around it, so the fragment alone would lose that without a word.
 */
function carriedBy(html: string): Descendant[] | undefined {
  // Read from the string, as cells copied without their table lose their elements when parsed. It is
  // base64, so never escaped.
  const mark = /\sdata-slate-fragment="([\w+/=]+)"/.exec(html)?.[1];
  const fragment = mark === undefined ? undefined : fragmentIn(mark);
  if (fragment === undefined) return undefined;
  const { body } = inertDocument(html);
  const objects = body.querySelectorAll('[data-slate-void="true"]');
  for (const each of objects) each.remove();
  const held = heldIn(fragment);
  const same =
    objects.length === held.objects && unspaced(body.textContent) === unspaced(held.words);
  return same ? fragment : undefined;
}

/**
 * Takes an editor's marks out of `body`. Plate takes what has them for its own and reads it by no rule of
 * ours: the headings, lists and tables of Writer's text changed in another page became one line, and a
 * citation, or any element with its class name, an object with nothing in it.
 */
function withoutMarks(body: HTMLElement): void {
  // What holds the caret in an empty line, unless another page's words were written in it.
  for (const each of body.querySelectorAll("[data-slate-spacer], [data-slate-zero-width]")) {
    if (unspaced(each.textContent) === "") each.remove();
  }
  for (const each of body.querySelectorAll("*")) {
    for (const name of each.getAttributeNames())
      if (name.startsWith("data-slate-")) each.removeAttribute(name);
    each.classList.remove(...[...each.classList].filter((name) => name.startsWith("slate-")));
  }
}

/** Elements that only draw a box, each on lines of its own, and every element that does. */
const BOXES =
  "address, article, aside, blockquote, center, dd, details, div, dl, dt, fieldset, figcaption, figure, footer, form, header, hgroup, legend, main, nav, section, summary";
const BLOCKS = `${BOXES}, h1, h2, h3, h4, h5, h6, li, ol, p, pre, table, td, th, tr, ul`;

const isBlock = (node: Node) =>
  node instanceof Element && (node.matches(BLOCKS) || node.querySelector(BLOCKS) !== null);
const hasWords = (node: Node) =>
  !(node instanceof Comment) && unspaced(node.textContent ?? "") !== "";

/** Whether the spaces of `words` are drawn as written, as in code. */
function keepsSpaces(words: Text): boolean {
  for (let at = words.parentElement; at !== null; at = at.parentElement) {
    if (at.style.whiteSpace !== "") return /^(pre|break-spaces)/.test(at.style.whiteSpace);
    if (at.matches("pre, textarea")) return true;
  }
  return false;
}

/** Puts each run of `box` that stands beside a block in a paragraph, and leaves out those with no words. */
function inParagraphs(box: HTMLElement): void {
  let line: ChildNode[] = [];
  const end = () => {
    if (line.some(hasWords)) {
      const paragraph = box.ownerDocument.createElement("p");
      paragraph.style.whiteSpace = box.style.whiteSpace;
      line[0]?.before(paragraph);
      paragraph.append(...line);
    } else {
      for (const each of line) each.remove();
    }
    line = [];
  };
  // Taken before any of them moves.
  for (const node of Array.from(box.childNodes)) {
    if (isBlock(node)) end();
    else line.push(node);
  }
  end();
}

/**
 * Leaves the breaks under `body` that a browser draws, out of its own and the `added` ones at the edges of
 * boxes. An edge breaks a line only where something stands on it, and a break at the end of a block draws
 * nothing, so each is held until something follows it.
 */
function drawnBreaks(body: HTMLElement, added: ReadonlySet<Element>): void {
  const page = body.ownerDocument;
  let held: Element | null = null;
  let begun = false;
  const edge = () => {
    held?.remove();
    held = null;
    begun = false;
  };
  const visit = (node: ChildNode) => {
    if (node instanceof Text) {
      const exact = keepsSpaces(node);
      // Ends of lines written in the text, as breaks: Plate drops the last one of a block.
      const ends = exact ? (/\n+$/.exec(node.data)?.[0].length ?? 0) : 0;
      const breaks = Array.from({ length: ends }, () => page.createElement("br"));
      if (exact && node.data.startsWith("\n") && held !== null && added.has(held)) held.remove();
      node.data = node.data.slice(0, node.data.length - ends);
      node.after(...breaks);
      if (exact ? node.data !== "" : hasWords(node)) {
        held = null;
        begun = true;
      } else if (!begun) {
        // The page's own layout, which would begin the next line with a space.
        node.remove();
      }
      for (const each of breaks) visit(each);
    } else if (node instanceof Element && node.tagName === "BR") {
      if (added.has(node) && !begun) {
        node.remove();
        return;
      }
      held = node;
      begun = false;
    } else if (node instanceof Element) {
      const block = node.matches(BLOCKS);
      if (block) edge();
      for (const each of Array.from(node.childNodes)) visit(each);
      if (block) edge();
    }
  };
  for (const each of Array.from(body.childNodes)) visit(each);
  edge();
  // Plate makes an empty paragraph of a break with no words beside it, but not of one in a `span`.
  for (const each of body.querySelectorAll("br")) {
    const beside = [each.previousSibling, each.nextSibling];
    if (beside.some((one) => one instanceof Text && one.data.trim() !== "")) continue;
    const line = page.createElement("span");
    each.replaceWith(line);
    line.append(each);
  }
}

/**
 * Keeps the lines of `body` apart where the page marks them as boxes, as mail programs and code do: no
 * rule reads a box, so its words ran into the next one's. Each becomes a paragraph, or a line of the item,
 * cell, code or link it stands in, which hold no paragraphs.
 */
function inLines(body: HTMLElement): void {
  const page = body.ownerDocument;
  const added = new Set<Element>();
  for (const box of body.querySelectorAll<HTMLElement>(BOXES)) {
    if (box.closest("pre, li, td, th, a") === null) continue;
    const edges = [page.createElement("br"), page.createElement("br")] as const;
    for (const each of edges) added.add(each);
    const line = page.createElement("span");
    line.style.whiteSpace = box.style.whiteSpace;
    line.append(...box.childNodes);
    const held = box.style.whiteSpace === "" ? line.childNodes : [line];
    box.replaceWith(edges[0], ...held, edges[1]);
  }
  if ([...body.children].some(isBlock)) inParagraphs(body);
  for (const box of body.querySelectorAll<HTMLElement>(BOXES)) {
    inParagraphs(box);
    for (const each of box.children) {
      // A `pre` has a value of its own, and takes none from its box.
      if (each instanceof HTMLElement && !each.matches("pre") && each.style.whiteSpace === "")
        each.style.whiteSpace = box.style.whiteSpace;
    }
    box.replaceWith(...box.childNodes);
  }
  drawnBreaks(body, added);
}

/**
 * Another page's HTML, read by Plate. Its own reader parses the string itself, which the policy
 * production sends refuses, so there nothing was pasted.
 */
export const PasteHtmlPlugin = toPlatePlugin(
  HtmlPlugin.extend({
    parser: {
      deserialize: ({ api, data }) => {
        const { body } = inertDocument(data);
        // Code and styles are not words of the page.
        for (const each of body.querySelectorAll("script, style, noscript, template"))
          each.remove();
        withoutMarks(body);
        inLines(body);
        return api.html.deserialize({ element: body });
      },
    },
  }),
);

/**
 * Text copied from Writer is pasted from the fragment it carries, as it was. A browser hands the editor's
 * own clipboard format over only where it knows it: Firefox does not, and no browser does for another's.
 * The HTML holds the fragment too, and Plate would read that HTML as another page's. In place of Plate's
 * own reader of the format, which checks nothing. What is refused here is pasted as any page's HTML is.
 */
export const PastePlugin = toPlatePlugin(
  AstPlugin.extend({
    parser: {
      format: ["application/x-slate-fragment", "text/html"],
      deserialize: ({ data, mimeType }) =>
        mimeType === "text/html" ? carriedBy(data) : fragmentIn(data),
    },
  }),
).overrideEditor(({ editor, tf: { insertData } }) => ({
  transforms: {
    // slate-dom's own reader, asked where no other took the paste, checks nothing either.
    insertFragmentData: () => false,
    insertData(data) {
      // Code takes the plain text: HTML says its spaces and empty lines in too many ways.
      const plain = data.getData("text/plain").replaceAll(/\r\n?/g, "\n");
      if (plain !== "" && editor.api.above({ match: { type: "code" } }))
        editor.tf.insertText(plain);
      else insertData(data);
    },
  },
}));
