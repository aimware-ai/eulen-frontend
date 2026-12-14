import type { TNode } from "platejs";
import {
  createPlatePlugin,
  ParagraphPlugin,
  PlateElement,
  type PlateElementProps,
  PlateLeaf,
  type PlateLeafProps,
  useReadOnly,
} from "platejs/react";
import { isListNode, isTextBlock } from "./commands";
import { type Citation, citationSchema } from "./content";
import { DiagramPicture } from "./DiagramPicture";
import { useT } from "./words";

/**
 * The editor's schema (32-writer.md §5): one plugin per kind of node the backend's content model holds
 * (`content.ts`), each drawn as the semantic element it is, and a normalizer that keeps the tree inside
 * that model whatever a paste or a command produced: blocks at the top, one level of list, links only
 * around text, headings as plain text. Every block resolves its own direction (`dir="auto"`), so an
 * English paragraph in an Arabic document, or the reverse, reads in its own direction.
 */

/** A node's own text, its leaves' in order. */
function textOf(node: TNode): string {
  if (typeof node["text"] === "string") return node["text"];
  const children = node["children"];
  return Array.isArray(children) ? children.map((child: TNode) => textOf(child)).join("") : "";
}

/**
 * The element's attributes with `dir="auto"` once it holds text. Plate types `dir` as `"rtl"` only (the
 * editor-wide direction it sets itself); `auto` is the HTML value that lets each block resolve its own.
 * An empty block has nothing to resolve from, and every engine lays it out left to right, so in an
 * Arabic document the caret started at the left: until its first letter, it follows the editor's
 * direction (`src/styles/text-direction.css` does the same for fields).
 */
function withDirection(props: PlateElementProps): PlateElementProps["attributes"] {
  if (textOf(props.element).trim() === "") return props.attributes;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Plate types `dir` as "rtl" only; "auto" is valid HTML and what each block needs.
  return { ...props.attributes, dir: "auto" } as unknown as PlateElementProps["attributes"];
}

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
  return (
    <PlateLeaf
      {...props}
      className="eulen-writer-cited"
      attributes={{
        ...props.attributes,
        ...(citation === undefined ? {} : { "data-quote": citation.quote }),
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

function typeOf(node: TNode): string | undefined {
  return "type" in node && typeof node.type === "string" ? node.type : undefined;
}

const TOP = new Set(["p", "h1", "h2", "h3", "ul", "ol", "diagram", "other"]);
const HEADINGS = new Set(["h1", "h2", "h3"]);

/** Keeps the tree inside the backend's model after any change (32-writer.md §5.4). */
const Normalizer = createPlatePlugin({ key: "writerShape" }).overrideEditor(
  ({ editor, tf: { normalizeNode } }) => ({
    transforms: {
      normalizeNode(entry, options) {
        const [node, path] = entry;
        const type = typeOf(node);
        if (path.length === 1) {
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
        if (type !== undefined && isTextBlock(node)) {
          for (const [index, child] of node.children.entries()) {
            const childType = typeOf(child);
            const at = [...path, index];
            if (childType !== undefined && childType !== "a") {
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
              if ("bold" in child || "italic" in child || "citation" in child) {
                editor.tf.unsetNodes(["bold", "italic", "citation"], { at });
                return;
              }
            }
          }
        }
        if (type === "a") {
          const children = "children" in node && Array.isArray(node.children) ? node.children : [];
          for (const [index, child] of children.entries()) {
            if (typeOf(child) !== undefined) {
              editor.tf.unwrapNodes({ at: [...path, index] });
              return;
            }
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
  Normalizer,
];
