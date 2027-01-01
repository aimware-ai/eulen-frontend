import { AstPlugin, type Descendant, HtmlPlugin } from "platejs";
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
      runs: z.array(runSchema).min(1),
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
        entries: z.array(entrySchema),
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

/** The fragment copied HTML carries (slate-dom's `data-slate-fragment`): base64, so never escaped. */
function carriedBy(html: string): string {
  return /\sdata-slate-fragment="([\w+/=]+)"/.exec(html)?.[1] ?? "";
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
        fragmentIn(mimeType === "text/html" ? carriedBy(data) : data),
    },
  }),
).overrideEditor(() => ({
  // slate-dom's own reader, asked where no other took the paste, checks nothing either.
  transforms: { insertFragmentData: () => false },
}));
