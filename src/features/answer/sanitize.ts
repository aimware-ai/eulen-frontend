import type { Element, ElementContent, Root, RootContent } from "hast";
import { harden } from "rehype-harden";
import { defaultRehypePlugins, type StreamdownProps } from "streamdown";
import { MARKER_OPEN, type ResolvedMarker, rehypeCitations } from "./citations";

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

/** A citation marker's opening sentinel as it appears inside an address: percent-encoded UTF-8. */
const ENCODED_MARKER = encodeURIComponent(MARKER_OPEN);

/**
 * A bare address the parser linked on its own, written straight before a citation marker
 * (`https://example.org/a[1]`), takes the marker into the link. It is cut where the marker begins, so
 * the link keeps only its address and the marker stays a marker; where the address alone is not one
 * an answer may link to, the words stay words.
 */
function cutAtMarker(link: Element, href: string): ElementContent[] | null {
  const [only] = link.children;
  if (link.children.length !== 1 || only?.type !== "text") return null;
  const at = only.value.indexOf(MARKER_OPEN);
  const encodedAt = href.indexOf(ENCODED_MARKER);
  if (at === -1 || encodedAt === -1) return null;
  const kept = at > 0 ? safeHref(href.slice(0, encodedAt)) : null;
  if (kept === null) return [only];
  return [
    {
      ...link,
      properties: { href: kept },
      children: [{ type: "text", value: only.value.slice(0, at) }],
    },
    { type: "text", value: only.value.slice(at) },
  ];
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
        const cut = cutAtMarker(child, href);
        if (cut !== null) {
          children.push(...cut);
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
