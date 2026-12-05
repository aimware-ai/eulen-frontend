import type { Element, ElementContent, Root, RootContent } from "hast";
import { harden } from "rehype-harden";
import { defaultRehypePlugins, type StreamdownProps } from "streamdown";
import { type ResolvedMarker, rehypeCitations } from "./citations";

type PluggableList = NonNullable<StreamdownProps["rehypePlugins"]>;
type Pluggable = PluggableList[number];

/**
 * How model output becomes safe elements (FRONTEND_TECH_STACK.md §8.2, "Content sanitization"; §3.6).
 * Model output is untrusted (CLAUDE.md §7.4), and nothing here writes a string into an HTML sink: the
 * Markdown is parsed into a tree and rendered as React elements, so the page's one Trusted Types policy
 * (`src/lib/security/trusted-types.ts`) needs no HTML rule at all, and lint keeps it that way.
 *
 * In order:
 * 1. Raw HTML in the answer is parsed into the tree (`raw`), so it is judged as elements, never
 *    passed through as markup.
 * 2. `sanitize` keeps only GitHub's safe set of elements and attributes: no script, style, frame,
 *    form, event handler or `style` attribute survives, and ids are prefixed so an answer cannot
 *    clobber the page's own.
 * 3. `harden` refuses dangerous addresses and shows every picture as its description: an answer's
 *    images would load from third parties, which the CSP refuses anyway (`img-src`).
 * 4. `strictLinks` keeps only absolute `https:`, `http:` and `mailto:` links. Anything else (a
 *    relative address, a fragment, `tel:`, `irc:`, `blob:`) becomes the words it was written as.
 * 5. Citation markers become their controls (`citations.ts`), after everything above, so the elements
 *    they add are Eulen's, never the answer's.
 */

const LINK_PROTOCOLS = new Set(["https:", "http:", "mailto:"]);

/** The link an answer may carry: an absolute address in one of the three schemes, or none. */
export function safeHref(href: unknown): string | null {
  if (typeof href !== "string") return null;
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  return LINK_PROTOCOLS.has(url.protocol) ? url.href : null;
}

function strictLinks() {
  const visit = (node: Root | Element) => {
    const children: (RootContent | ElementContent)[] = [];
    for (const child of node.children) {
      if (child.type !== "element") {
        children.push(child);
        continue;
      }
      visit(child);
      if (child.tagName === "a") {
        const href = safeHref(child.properties["href"]);
        if (href === null) {
          children.push(...child.children);
          continue;
        }
        child.properties = { href };
      } else if (child.tagName === "img") {
        const alt = child.properties["alt"];
        if (typeof alt === "string" && alt !== "") children.push({ type: "text", value: alt });
        continue;
      }
      children.push(child);
    }
    node.children = children as typeof node.children;
  };
  return (tree: Root) => {
    visit(tree);
  };
}

const HARDEN: Pluggable = [
  harden,
  {
    allowedLinkPrefixes: ["*"],
    allowedImagePrefixes: [],
    allowDataImages: false,
    allowedProtocols: [],
    linkBlockPolicy: "text-only",
    imageBlockPolicy: "text-only",
  },
];

function required(name: string): Pluggable {
  const plugin = defaultRehypePlugins[name];
  if (plugin === undefined) throw new Error(`Streamdown has no ${name} plugin`);
  return plugin;
}

/** The rehype plugins for one answer, whose resolved citation markers are `markers`. */
export function rehypePlugins(markers: readonly ResolvedMarker[]): PluggableList {
  return [
    required("raw"),
    required("sanitize"),
    required("undoubleClobberPrefix"),
    HARDEN,
    strictLinks,
    [rehypeCitations, { markers }],
  ];
}
