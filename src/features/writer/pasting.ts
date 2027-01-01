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
        // Plate takes what has an editor's marks for its own and reads it by no rule of ours: the
        // headings, lists and tables of Writer's text changed in another page became one line, and a
        // citation, or any element with its class name, an object with nothing in it.
        for (const each of body.querySelectorAll("[data-slate-spacer], [data-slate-zero-width]"))
          each.remove();
        for (const each of body.querySelectorAll("*")) {
          for (const name of each.getAttributeNames())
            if (name.startsWith("data-slate-")) each.removeAttribute(name);
          each.classList.remove(...[...each.classList].filter((name) => name.startsWith("slate-")));
        }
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
).overrideEditor(() => ({
  // slate-dom's own reader, asked where no other took the paste, checks nothing either.
  transforms: { insertFragmentData: () => false },
}));
