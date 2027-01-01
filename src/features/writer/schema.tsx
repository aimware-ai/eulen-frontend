import { type Descendant, NodeApi, type TNode } from "platejs";
import {
  createPlatePlugin,
  ParagraphPlugin,
  PlateElement,
  type PlateElementProps,
  PlateLeaf,
  type PlateLeafProps,
  useReadOnly,
} from "platejs/react";
import { asInline, ClosedPlugin, endsClosed, typeOf } from "./closed";
import { CopyPlugin } from "./copying";
import { isListNode, isTextBlock } from "./commands";
import { type Citation, citationSchema, isInline, type ReferenceElement } from "./content";
import { DiagramPicture } from "./DiagramPicture";
import { withDirection } from "./direction";
import {
  Bibliography,
  Cell,
  Code,
  DisplayFormula,
  elementAs,
  InlineFormula,
  Reference,
  Row,
  Table,
} from "./objects";
import { PasteHtmlPlugin, PastePlugin } from "./pasting";
import { useRetractedSources } from "./retracted";
import { useT } from "./words";

/**
 * The editor's schema (32-writer.md §5): one plugin per kind of node the backend's content model holds
 * (`content.ts`), each drawn as the semantic element it is, and a normalizer that keeps the tree inside
 * that model whatever a paste or a command produced: blocks at the top, one level of list, links only
 * around text, headings and code as plain text, every row of a table as wide as the others. Every block resolves its own direction (`dir="auto"`), so an
 * English paragraph in an Arabic document, or the reverse, reads in its own direction.
 */

function Paragraph(props: PlateElementProps) {
  return (
    <PlateElement {...props} as="p" attributes={withDirection(props)} className="eulen-writer-p" />
  );
}

function headingOf(level: 1 | 2 | 3) {
  const tag = `h${level}` as const;
  return function Heading(props: PlateElementProps) {
    return (
      <PlateElement
        {...props}
        as={tag}
        attributes={withDirection(props)}
        className={`eulen-writer-${tag}`}
      />
    );
  };
}

function BulletedList(props: PlateElementProps) {
  return <PlateElement {...props} as="ul" className="eulen-writer-list" />;
}

function NumberedList(props: PlateElementProps) {
  const element = props.element;
  const start = "start" in element && typeof element.start === "number" ? element.start : undefined;
  return (
    <PlateElement
      {...props}
      as="ol"
      attributes={{ ...props.attributes, ...(start === undefined ? {} : { start }) }}
      className="eulen-writer-list"
    />
  );
}

function ListItem(props: PlateElementProps) {
  return (
    <PlateElement
      {...props}
      as="li"
      attributes={withDirection(props)}
      className="eulen-writer-li"
    />
  );
}

/**
 * A link: an anchor, so it reads as one to assistive technology, that the caret moves through like text
 * (a click edits; the address opens from the link dialog). Only the addresses the backend keeps reach
 * `href`; any other is drawn without one.
 */
function Link(props: PlateElementProps) {
  const element = props.element;
  const url = "url" in element ? element.url : undefined;
  const safe =
    typeof url === "string" && /^(https?:\/\/|mailto:)/i.test(url.trim()) ? url.trim() : undefined;
  return (
    <PlateElement
      {...props}
      as="a"
      attributes={{
        ...props.attributes,
        ...(safe === undefined ? {} : { href: safe }),
        rel: "noopener noreferrer",
        target: "_blank",
      }}
      className="eulen-writer-link"
    />
  );
}

/** Text resting on a cited passage: marked as evidence is everywhere (02-direction §6.1). */
function CitedLeaf(props: PlateLeafProps) {
  const leaf = props.leaf;
  const citation: Citation | undefined =
    "citation" in leaf && typeof leaf.citation === "object" && leaf.citation !== null
      ? citationSchema.safeParse(leaf.citation).data
      : undefined;
  const retracted = useRetractedSources().has(citation?.chunk_id ?? "");
  return (
    <PlateLeaf
      {...props}
      className="eulen-writer-cited"
      attributes={{
        ...props.attributes,
        ...(citation === undefined ? {} : { "data-quote": citation.quote }),
        ...(retracted ? { "data-retracted": "" } : {}),
      }}
    />
  );
}

/**
 * A diagram: the server's picture of its source and the source under a disclosure, editable
 * (`DiagramPicture.tsx`); Update diagram writes the new source into the block.
 */
function Diagram(props: PlateElementProps) {
  const readOnly = useReadOnly();
  const element = props.element;
  const format = "format" in element && typeof element.format === "string" ? element.format : "";
  const spec = "spec" in element && typeof element.spec === "string" ? element.spec : "";
  const update = (next: string) => {
    const path = props.editor.api.findPath(element);
    if (path !== undefined) props.editor.tf.setNodes({ spec: next }, { at: path });
  };
  return (
    <PlateElement {...props} className="eulen-writer-diagram">
      <DiagramPicture format={format} spec={spec} readOnly={readOnly} onUpdate={update} />
      {props.children}
    </PlateElement>
  );
}

/** A block of a kind this app does not know: said so, and kept as it came (`content.ts`). */
function Other(props: PlateElementProps) {
  const t = useT();
  return (
    <PlateElement {...props} className="eulen-writer-other">
      <p contentEditable={false} className="eulen-writer-muted">
        {t("writer.other")}
      </p>
      {props.children}
    </PlateElement>
  );
}

const TOP = new Set([
  "p",
  "h1",
  "h2",
  "h3",
  "ul",
  "ol",
  "table",
  "code",
  "math",
  "diagram",
  "bibliography",
  "other",
]);
const HEADINGS = new Set(["h1", "h2", "h3"]);

const MARKS = ["bold", "italic", "citation"];

/** A formula's or a citation's words, for where only plain text can stand. */
function wordsOf(node: TNode): string {
  if ("run" in node) return elementAs<{ run: { text: string } }>(node).run.text;
  if ("runs" in node) {
    return elementAs<ReferenceElement>(node)
      .runs.map((run) => run.text)
      .join("");
  }
  return NodeApi.string(node);
}

/** Keeps the tree inside the backend's model after any change (31-writer-architecture.md §10.3). */
const Normalizer = createPlatePlugin({ key: "writerShape" }).overrideEditor(
  ({ editor, tf: { normalizeNode } }) => ({
    transforms: {
      normalizeNode(entry, options) {
        const [node, path] = entry;
        const type = typeOf(node);
        // A document that ends in a table or the like has a line after it to write on.
        if (path.length === 0 && endsClosed(editor)) {
          editor.tf.insertNodes(
            { type: "p", children: [{ text: "" }] },
            { at: [editor.children.length] },
          );
          return;
        }
        // A block pasted with no type is a paragraph; inside another, only its words.
        if (path.length > 0 && type === undefined && "children" in node) {
          if (path.length === 1) editor.tf.setNodes({ type: "p" }, { at: path });
          else editor.tf.unwrapNodes({ at: path });
          return;
        }
        if (path.length === 1) {
          if (type !== undefined && isInline(type)) {
            editor.tf.wrapNodes({ type: "p", children: [] }, { at: path });
            return;
          }
          if (type === "tr") {
            editor.tf.wrapNodes({ type: "table", header: false, children: [] }, { at: path });
            return;
          }
          // A list item on its own is a paragraph; anything else unknown at the top becomes one too.
          if (type === "li" || (type !== undefined && !TOP.has(type))) {
            editor.tf.setNodes({ type: "p" }, { at: path });
            return;
          }
          if (type === undefined) {
            editor.tf.wrapNodes({ type: "p", children: [] }, { at: path });
            return;
          }
        }
        if (isListNode(node)) {
          if (node.children.length === 0) {
            editor.tf.removeNodes({ at: path });
            return;
          }
          for (const [index, child] of node.children.entries()) {
            const childType = typeOf(child);
            if (childType === "li") continue;
            const at = [...path, index];
            if (childType === "p" || (childType !== undefined && HEADINGS.has(childType))) {
              editor.tf.setNodes({ type: "li" }, { at });
            } else if (childType === "ul" || childType === "ol") {
              // One level of list: a list inside one gives up its items to it, in their order.
              editor.tf.unwrapNodes({ at });
            } else if (childType !== undefined) {
              // A diagram inside a list leaves it, splitting the list where it stood.
              editor.tf.liftNodes({ at });
            } else {
              editor.tf.wrapNodes({ type: "li", children: [] }, { at });
            }
            return;
          }
        }
        if ((type === "table" || type === "tr") && "children" in node) {
          const inner = type === "table" ? "tr" : "td";
          const children = elementAs<{ children: Descendant[] }>(node).children;
          for (const [index, child] of children.entries()) {
            const childType = typeOf(child);
            const at = [...path, index];
            if (childType === inner) continue;
            if (childType === undefined && NodeApi.string(child).trim() === "") {
              if (children.length === 1) editor.tf.removeNodes({ at: path });
              else editor.tf.removeNodes({ at });
            } else if (type === "table" && childType !== "td" && childType !== undefined) {
              // Something that is not a row (a pasted caption, a list) leaves the table.
              editor.tf.liftNodes({ at });
            } else {
              editor.tf.wrapNodes({ type: inner, children: [] }, { at });
            }
            return;
          }
          if (children.length === 0) {
            editor.tf.removeNodes({ at: path });
            return;
          }
          if (type === "table") {
            const widths = children.map(
              (row) => elementAs<{ children: Descendant[] }>(row).children.length,
            );
            const widest = Math.max(...widths);
            for (const [index, width] of widths.entries()) {
              if (width === widest) continue;
              editor.tf.insertNodes(
                Array.from({ length: widest - width }, () => ({
                  type: "td",
                  children: [{ text: "" }],
                })),
                { at: [...path, index, width] },
              );
              return;
            }
          }
        }
        if ((type === "td" || type === "code") && "children" in node) {
          const children = elementAs<{ children: Descendant[] }>(node).children;
          const plainOnly = type === "code";
          if (
            children.some((child) => {
              const childType = typeOf(child);
              return childType !== undefined && (plainOnly || !isInline(childType));
            })
          ) {
            // A cell is a line of text and code is only text: what was pasted into them becomes that.
            const lines = asInline(children);
            const next = plainOnly ? [{ text: lines.map(wordsOf).join("") }] : lines;
            editor.tf.withoutNormalizing(() => {
              for (let index = children.length - 1; index >= 0; index -= 1) {
                editor.tf.removeNodes({ at: [...path, index] });
              }
              editor.tf.insertNodes(next, { at: [...path, 0] });
            });
            return;
          }
          if (plainOnly) {
            const marked = children.findIndex((child) => MARKS.some((mark) => mark in child));
            if (marked >= 0) {
              editor.tf.unsetNodes(MARKS, { at: [...path, marked] });
              return;
            }
          }
        }
        if (type !== undefined && isTextBlock(node)) {
          for (const [index, child] of node.children.entries()) {
            const childType = typeOf(child);
            const at = [...path, index];
            if (childType !== undefined && !isInline(childType)) {
              // A block inside a paragraph or an item (pasted: a list inside an item, a paragraph inside
              // a quote) moves out after it, its own block, rather than gluing its words to the text.
              editor.tf.liftNodes({ at });
              return;
            }
            if (HEADINGS.has(type)) {
              // A heading is plain text in the backend's model: no links, no formatting.
              if (childType === "a") {
                editor.tf.unwrapNodes({ at });
                return;
              }
              if (childType !== undefined) {
                editor.tf.withoutNormalizing(() => {
                  editor.tf.removeNodes({ at });
                  editor.tf.insertNodes({ text: wordsOf(child) }, { at });
                });
                return;
              }
              if (MARKS.some((mark) => mark in child)) {
                editor.tf.unsetNodes(MARKS, { at });
                return;
              }
            }
          }
        }
        if (type === "a") {
          const children = "children" in node && Array.isArray(node.children) ? node.children : [];
          for (const [index, child] of children.entries()) {
            const childType = typeOf(child);
            if (childType === undefined) continue;
            const at = [...path, index];
            // A formula or a citation is not words to link: it stands beside the link, whole.
            if (childType === "formula" || childType === "reference") editor.tf.liftNodes({ at });
            else editor.tf.unwrapNodes({ at });
            return;
          }
        }
        normalizeNode(entry, options);
      },
    },
  }),
);

export const WRITER_PLUGINS = [
  ParagraphPlugin.withComponent(Paragraph),
  createPlatePlugin({
    key: "h1",
    node: { isElement: true, component: headingOf(1) },
    parsers: { html: { deserializer: { rules: [{ validNodeName: ["H1"] }] } } },
    // Enter at a heading's end starts a paragraph, as in every word processor.
    rules: { break: { splitReset: true } },
  }),
  createPlatePlugin({
    key: "h2",
    node: { isElement: true, component: headingOf(2) },
    parsers: { html: { deserializer: { rules: [{ validNodeName: ["H2"] }] } } },
    // Enter at a heading's end starts a paragraph, as in every word processor.
    rules: { break: { splitReset: true } },
  }),
  createPlatePlugin({
    key: "h3",
    node: { isElement: true, component: headingOf(3) },
    parsers: { html: { deserializer: { rules: [{ validNodeName: ["H3", "H4", "H5", "H6"] }] } } },
    // Enter at a heading's end starts a paragraph, as in every word processor.
    rules: { break: { splitReset: true } },
  }),
  createPlatePlugin({
    key: "ul",
    node: { isElement: true, component: BulletedList },
    parsers: { html: { deserializer: { rules: [{ validNodeName: "UL" }] } } },
  }),
  createPlatePlugin({
    key: "ol",
    node: { isElement: true, component: NumberedList },
    parsers: { html: { deserializer: { rules: [{ validNodeName: "OL" }] } } },
  }),
  createPlatePlugin({
    key: "li",
    node: { isElement: true, component: ListItem },
    rules: { break: { empty: "lift" }, delete: { start: "lift" } },
    parsers: { html: { deserializer: { rules: [{ validNodeName: "LI" }] } } },
  }),
  createPlatePlugin({
    key: "a",
    node: { isElement: true, isInline: true, component: Link },
    rules: { selection: { affinity: "outward" } },
    // A pasted link keeps its address only where the backend would keep it (`link_destination`).
    parsers: {
      html: {
        deserializer: {
          rules: [{ validNodeName: "A" }],
          query: ({ element }) =>
            /^(https?:\/\/|mailto:)/i.test(element.getAttribute("href") ?? ""),
          parse: ({ element }) => ({ type: "a", url: element.getAttribute("href") ?? "" }),
        },
      },
    },
  }),
  createPlatePlugin({
    key: "bold",
    node: { isLeaf: true },
    render: { as: "strong" },
    parsers: {
      html: {
        deserializer: {
          rules: [
            { validNodeName: ["STRONG", "B"] },
            { validStyle: { fontWeight: ["600", "700", "800", "900", "bold"] } },
          ],
          // Google Docs puts all it copies in a `b` whose own style says it is not bold.
          query: ({ element }) => !/^(normal|[1-5]00)$/.test(element.style.fontWeight),
        },
      },
    },
  }),
  createPlatePlugin({
    key: "italic",
    node: { isLeaf: true },
    render: { as: "em" },
    parsers: {
      html: {
        deserializer: {
          rules: [{ validNodeName: ["EM", "I"] }, { validStyle: { fontStyle: "italic" } }],
          query: ({ element }) => element.style.fontStyle !== "normal",
        },
      },
    },
  }),
  createPlatePlugin({ key: "citation", node: { isLeaf: true, component: CitedLeaf } }),
  createPlatePlugin({
    key: "diagram",
    node: { isElement: true, isVoid: true, component: Diagram },
  }),
  createPlatePlugin({ key: "other", node: { isElement: true, isVoid: true, component: Other } }),
  createPlatePlugin({
    key: "table",
    node: { isElement: true, component: Table },
    parsers: {
      html: {
        deserializer: {
          rules: [{ validNodeName: "TABLE" }],
          parse: ({ element }) => ({
            type: "table",
            header: element.querySelector("thead, th") !== null,
          }),
        },
      },
    },
  }),
  createPlatePlugin({
    key: "tr",
    node: { isElement: true, component: Row },
    parsers: { html: { deserializer: { rules: [{ validNodeName: "TR" }] } } },
  }),
  createPlatePlugin({
    key: "td",
    node: { isElement: true, component: Cell },
    parsers: { html: { deserializer: { rules: [{ validNodeName: ["TD", "TH"] }] } } },
  }),
  createPlatePlugin({
    key: "code",
    node: { isElement: true, component: Code },
    parsers: { html: { deserializer: { rules: [{ validNodeName: "PRE" }] } } },
  }),
  createPlatePlugin({
    key: "math",
    node: { isElement: true, isVoid: true, component: DisplayFormula },
  }),
  createPlatePlugin({
    key: "formula",
    node: { isElement: true, isInline: true, isVoid: true, component: InlineFormula },
  }),
  createPlatePlugin({
    key: "reference",
    node: { isElement: true, isInline: true, isVoid: true, component: Reference },
  }),
  createPlatePlugin({
    key: "bibliography",
    node: { isElement: true, isVoid: true, component: Bibliography },
  }),
  Normalizer,
  PasteHtmlPlugin,
  PastePlugin,
  ClosedPlugin,
  CopyPlugin,
];
