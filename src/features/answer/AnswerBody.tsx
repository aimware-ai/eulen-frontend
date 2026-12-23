import {
  Children,
  type ComponentProps,
  type CSSProperties,
  createContext,
  type ReactNode,
  use,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { Element as HastElement } from "hast";
import { type Components, Streamdown, useIsCodeFenceIncomplete } from "streamdown";
import { useIntl } from "react-intl";
import { logger } from "../../lib/log/log";
import { CitationMarker } from "./CitationMarker";
import { markCitations, type ResolvedMarker } from "./citations";
import { CodeBlock } from "./CodeBlock";
import { oneDelimiter } from "./delimiters";
import { directionOf } from "./direction";
import { type AnswerDiagrams, DiagramBlock } from "./DiagramBlock";
import { rehypePlugins } from "./sanitize";
import type { AnswerProps } from "./types";
import "./answer.css";

const log = logger("answer");

interface Shared {
  markers: readonly ResolvedMarker[];
  onOpenSource: ((citationId: string) => void) | undefined;
  /** `null` where the answer has no judged diagram block, so nothing in it can be drawn. */
  diagrams: AnswerDiagrams | null;
}

const SharedContext = createContext<Shared>({
  markers: [],
  onOpenSource: undefined,
  diagrams: null,
});

type Props<Tag extends keyof React.JSX.IntrinsicElements> = ComponentProps<Tag> & {
  /** The element in the answer's tree that Streamdown renders through this component. */
  node?: HastElement | undefined;
};

/*
 * Every block resolves its direction from its own first strong character (FRONTEND_TECH_STACK.md §5.2),
 * so an Arabic paragraph in an English answer reads right to left, and the reverse: a block of text by
 * `dir="auto"`, a block of blocks (a list, a table, a quotation) from its tree (`direction.ts`). A list
 * item takes its list's direction, so its marker stands on the side the list makes room on. Only the
 * element and its children pass through: the answer's attributes stay with the sanitizer's verdict.
 */
const P = ({ children }: Props<"p">) => <p dir="auto">{children}</p>;
const Li = ({ children }: Props<"li">) => <li>{children}</li>;
const Ul = ({ children, node }: Props<"ul">) => <ul dir={directionOf(node)}>{children}</ul>;
const Ol = ({ children, start, node }: Props<"ol">) => (
  <ol dir={directionOf(node)} start={start}>
    {children}
  </ol>
);
const H1 = ({ children }: Props<"h1">) => <h1 dir="auto">{children}</h1>;
const H2 = ({ children }: Props<"h2">) => <h2 dir="auto">{children}</h2>;
const H3 = ({ children }: Props<"h3">) => <h3 dir="auto">{children}</h3>;
const H4 = ({ children }: Props<"h4">) => <h4 dir="auto">{children}</h4>;
const H5 = ({ children }: Props<"h5">) => <h5 dir="auto">{children}</h5>;
const H6 = ({ children }: Props<"h6">) => <h6 dir="auto">{children}</h6>;
const Blockquote = ({ children, node }: Props<"blockquote">) => (
  <blockquote dir={directionOf(node)}>{children}</blockquote>
);

/*
 * Streamdown's own elements are styled for Tailwind (a `strong` is a `span` that only Tailwind makes
 * bold), which Eulen does not use (D32): every element it would draw is drawn here, as the plain,
 * semantic element, styled by answer.css.
 */
const Strong = ({ children }: Props<"strong">) => <strong>{children}</strong>;
const Sub = ({ children }: Props<"sub">) => <sub>{children}</sub>;
const Hr = () => <hr />;
const Thead = ({ children }: Props<"thead">) => <thead>{children}</thead>;
const Tbody = ({ children }: Props<"tbody">) => <tbody>{children}</tbody>;
const Tr = ({ children }: Props<"tr">) => <tr>{children}</tr>;
/** Footnotes, which GFM gathers in a section at the end. */
const Section = ({ children }: Props<"section">) => <section>{children}</section>;
/** Never reached: `sanitize.ts` turns every picture into its description first. */
const Img = () => null;

/** The text of a code element's children: the parser hands it over as one string. */
function textOf(children: ReactNode): string {
  return Children.toArray(children)
    .map((child) => (typeof child === "string" || typeof child === "number" ? String(child) : ""))
    .join("");
}

function Fence({ code, language }: { code: string; language: string }) {
  const incomplete = useIsCodeFenceIncomplete();
  const { diagrams } = use(SharedContext);
  if (diagrams !== null && language !== "") {
    return (
      <DiagramBlock code={code} language={language} incomplete={incomplete} diagrams={diagrams} />
    );
  }
  return <CodeBlock code={code} language={language} incomplete={incomplete} />;
}

function Code({ node: _node, className, children, ...rest }: Props<"code">) {
  // Streamdown marks a fenced block's `code` with `data-block`; inline code has none.
  if (!("data-block" in rest)) {
    return (
      <code className="eulen-answer-inline-code" dir="ltr" translate="no">
        {children}
      </code>
    );
  }
  const language = /(?:^|\s)language-(\S+)/.exec(className ?? "")?.[1] ?? "";
  // The parser ends a fenced block's text with the line break before its closing fence.
  return <Fence code={textOf(children).replace(/\n$/, "")} language={language} />;
}

function Sup({ node: _node, children, ...rest }: Props<"sup">) {
  const { markers, onOpenSource } = use(SharedContext);
  const index = Reflect.get(rest, "data-citation");
  const marker = typeof index === "string" ? markers[Number(index)] : undefined;
  if (marker !== undefined) return <CitationMarker marker={marker} onOpenSource={onOpenSource} />;
  return <sup>{children}</sup>;
}

function Span({ node: _node, children, className, ...rest }: Props<"span">) {
  // A formula KaTeX could not read: its TeX, as written, in the code face, without KaTeX's English
  // explanation in a tooltip.
  if (className?.split(" ").includes("katex-error")) {
    return (
      <span className="eulen-answer-math-error" dir="ltr" translate="no">
        {children}
      </span>
    );
  }
  return (
    <span className={className} {...rest}>
      {children}
    </span>
  );
}

function Anchor({ node: _node, href, children }: Props<"a">) {
  // `sanitize.ts` has already kept only absolute https:, http: and mailto: addresses.
  return (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow">
      {children}
    </a>
  );
}

function Table({ children, node }: Props<"table">) {
  // The table's direction sets its columns' order; each cell's text then takes its own (`Th`, `Td`).
  const dir = directionOf(node);
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrolling region must be reachable by keyboard (WCAG 2.1.1).
    <div className="eulen-answer-table" tabIndex={0} dir={dir}>
      <table dir={dir}>{children}</table>
    </div>
  );
}

/**
 * A column's GFM alignment arrives as `text-align: left | right | center`. It becomes logical
 * (`start`, `end`), so a column aligned to the end stays at the end in either direction.
 */
function logicalAlign(style: CSSProperties | undefined): "start" | "end" | "center" | undefined {
  const align = style?.textAlign;
  if (align === "left") return "start";
  if (align === "right") return "end";
  if (align === "center") return "center";
  return undefined;
}

const Th = ({ children, style }: Props<"th">) => (
  <th dir="auto" data-align={logicalAlign(style)}>
    {children}
  </th>
);
const Td = ({ children, style }: Props<"td">) => (
  <td dir="auto" data-align={logicalAlign(style)}>
    {children}
  </td>
);

const COMPONENTS: Components = {
  p: P,
  li: Li,
  ul: Ul,
  ol: Ol,
  h1: H1,
  h2: H2,
  h3: H3,
  h4: H4,
  h5: H5,
  h6: H6,
  blockquote: Blockquote,
  a: Anchor,
  code: Code,
  sup: Sup,
  span: Span,
  table: Table,
  thead: Thead,
  tbody: Tbody,
  tr: Tr,
  th: Th,
  td: Td,
  strong: Strong,
  sub: Sub,
  hr: Hr,
  section: Section,
  img: Img,
};

/** Whether an answer (`delimiters.ts`) may hold a formula: `$$…$$` only, so prices are never read as math. */
function mayHoldMath(markdown: string): boolean {
  return markdown.includes("$$");
}

type MathPlugin = typeof import("./math").math;

/** The formula plugin, loaded the first time an answer needs it. */
function useMath(needed: boolean): MathPlugin | null {
  const [plugin, setPlugin] = useState<MathPlugin | null>(null);
  useEffect(() => {
    let current = true;
    if (needed && plugin === null) {
      import("./math")
        .then(({ math }) => {
          if (current) setPlugin(math);
        })
        .catch((error: unknown) => {
          // Formulas stay readable as their TeX; only their typesetting is missing.
          log.warn("The formula typesetter could not load: {error}", { error });
        });
    }
    return () => {
      current = false;
    };
  }, [needed, plugin]);
  return plugin;
}

/*
 * Every value handed to Streamdown keeps its identity from one update to the next, as an answer
 * streams: it compares its options by identity, and a new one redraws every block rather than only the
 * last, which is the one that grew (FRONTEND_TECH_STACK.md §8.1 C).
 */
const NO_CITATIONS: NonNullable<AnswerProps["citations"]> = [];
const NO_MARKERS: NonNullable<AnswerProps["citationMarkers"]> = [];
const NO_DIAGRAMS: NonNullable<AnswerProps["diagrams"]> = [];
const LINK_SAFETY = { enabled: false } as const;

/** The renderer itself, loaded with its own chunk (`Answer.tsx`). */
export default function AnswerBody({
  content,
  streaming = false,
  citations = NO_CITATIONS,
  citationMarkers = NO_MARKERS,
  diagrams = NO_DIAGRAMS,
  onOpenSource,
}: AnswerProps) {
  // The same length, so the backend's offsets of the markers still hold.
  const written = useMemo(() => oneDelimiter(content), [content]);
  const marked = useMemo(
    () => markCitations(written, citationMarkers, citations),
    [written, citationMarkers, citations],
  );
  const plugins = useMemo(() => rehypePlugins(marked.markers), [marked.markers]);
  // The answer's whole text matters to diagrams only: without any, a new word changes nothing shared,
  // so the blocks already drawn are not drawn again while an answer streams.
  const diagramContent = diagrams.length > 0 ? content : null;
  const shared = useMemo<Shared>(
    () => ({
      markers: marked.markers,
      onOpenSource,
      diagrams: diagramContent === null ? null : { content: diagramContent, entries: diagrams },
    }),
    [marked.markers, onOpenSource, diagramContent, diagrams],
  );
  const math = useMath(mayHoldMath(written));
  const mathPlugins = useMemo(() => (math === null ? undefined : { math }), [math]);
  const intl = useIntl();
  const footnotesLabel = intl.formatMessage({ id: "answer.footnotes" });
  // GFM footnotes: their heading is the interface's, shown; their links back are fragments, which an
  // answer may not carry (sanitize.ts), so they are drawn as nothing rather than as a bare "↩".
  const remarkRehypeOptions = useMemo(
    () => ({
      footnoteLabel: footnotesLabel,
      footnoteLabelProperties: {},
      // A function, since an empty string is read as "use the default ↩".
      footnoteBackContent: () => [],
      footnoteBackLabel: footnotesLabel,
    }),
    [footnotesLabel],
  );

  return (
    <SharedContext value={shared}>
      <Streamdown
        className="eulen-answer-body"
        mode={streaming ? "streaming" : "static"}
        parseIncompleteMarkdown={streaming}
        isAnimating={streaming}
        components={COMPONENTS}
        rehypePlugins={plugins}
        remarkRehypeOptions={remarkRehypeOptions}
        plugins={mathPlugins}
        controls={false}
        lineNumbers={false}
        linkSafety={LINK_SAFETY}
      >
        {marked.text}
      </Streamdown>
    </SharedContext>
  );
}
