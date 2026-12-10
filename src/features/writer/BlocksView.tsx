import type { ReactNode } from "react";
import { type Block, isDiagram, isHeading, isList, isParagraph, type Run } from "./content";
import { type Stretch, type WordPiece, wordChanges } from "./diff";
import { isolate, useT } from "./words";

/**
 * A document's blocks drawn to read, not to edit (32-writer.md §5.6): what a suggestion and a past
 * version are shown with. The same semantic elements and the same styles as the editor, so a version
 * looks like the document it was; and, for a comparison, tracked changes in the convention every
 * word processor and every lawyer's redline uses: removed text struck through, added text underlined,
 * each also said in words to assistive technology and marked by more than color.
 */

function RunView({ run }: { run: Run }) {
  const t = useT();
  let node: ReactNode = run.text;
  if (run.bold) node = <strong>{node}</strong>;
  if (run.italic) node = <em>{node}</em>;
  if (run.citation) {
    const { quote, page } = run.citation;
    node = (
      <span className="eulen-writer-cited">
        {node}
        <span className="eulen-visually-hidden">
          {page === null || page === undefined
            ? t("writer.cited", { quote: isolate(quote) })
            : t("writer.citedPage", { quote: isolate(quote), page: String(page) })}
        </span>
      </span>
    );
  }
  if (run.link) node = <span className="eulen-writer-link">{node}</span>;
  return node;
}

function Runs({ runs }: { runs: readonly Run[] }) {
  return runs.map((run, index) => <RunView key={index} run={run} />);
}

export function BlockView({ block }: { block: Block }) {
  const t = useT();
  if (isHeading(block)) {
    // The levels the student chose, as the editor draws them.
    const Tag = (["h1", "h2", "h3"] as const)[block.level - 1] ?? "h3";
    return (
      <Tag className={`eulen-writer-h${block.level}`} dir="auto">
        {block.text}
      </Tag>
    );
  }
  if (isParagraph(block)) {
    return (
      <p className="eulen-writer-p" dir="auto">
        <Runs runs={block.runs} />
      </p>
    );
  }
  if (isList(block)) {
    const items = block.items.map((item, index) => (
      <li key={index} className="eulen-writer-li" dir="auto">
        <Runs runs={item} />
      </li>
    ));
    return block.type === "numbered_list" ? (
      <ol className="eulen-writer-list" start={block.start}>
        {items}
      </ol>
    ) : (
      <ul className="eulen-writer-list">{items}</ul>
    );
  }
  if (isDiagram(block)) {
    return (
      <figure className="eulen-writer-diagram-figure">
        <figcaption className="eulen-writer-muted">
          {t(block.format === "chart" ? "writer.diagram.chart" : "writer.diagram.mermaid")}
        </figcaption>
        <pre className="eulen-writer-diagram-code" dir="ltr">
          {block.spec}
        </pre>
      </figure>
    );
  }
  return <p className="eulen-writer-muted">{t("writer.other")}</p>;
}

/** Removed words: struck through, and said. */
export function Removed({ children }: { children: ReactNode }) {
  const t = useT();
  return (
    <del className="eulen-writer-del">
      <span className="eulen-visually-hidden">{t("writer.review.removed")}</span>
      {children}
    </del>
  );
}

/** Added words: underlined, and said. */
export function Added({ children }: { children: ReactNode }) {
  const t = useT();
  return (
    <ins className="eulen-writer-ins">
      <span className="eulen-visually-hidden">{t("writer.review.added")}</span>
      {children}
    </ins>
  );
}

function Words({ pieces }: { pieces: readonly WordPiece[] }) {
  return pieces.map((piece, index) =>
    piece.kind === "same" ? (
      <span key={index}>{piece.text}</span>
    ) : piece.kind === "removed" ? (
      <Removed key={index}>{piece.text}</Removed>
    ) : (
      <Added key={index}>{piece.text}</Added>
    ),
  );
}

/**
 * One change, drawn: a block rewritten in place shows the words that changed inside it; otherwise the
 * removed blocks are struck through and the added ones underlined, in reading order.
 */
export function ChangeView({ removed, added }: { removed: Block[]; added: Block[] }) {
  const t = useT();
  const [only] = removed;
  const [replacement] = added;
  if (
    removed.length === 1 &&
    added.length === 1 &&
    only !== undefined &&
    replacement !== undefined
  ) {
    const pieces = wordChanges(only, replacement);
    if (pieces !== null) {
      const textChanged = pieces.some((piece) => piece.kind !== "same");
      if (!textChanged) {
        return (
          <div className="eulen-writer-change-body">
            <BlockView block={replacement} />
            <p className="eulen-writer-muted">{t("writer.review.formatting")}</p>
          </div>
        );
      }
      const Tag = isHeading(replacement) ? "p" : isList(replacement) ? "div" : "p";
      return (
        <div className="eulen-writer-change-body">
          <Tag
            className={
              isHeading(replacement) ? `eulen-writer-h${replacement.level}` : "eulen-writer-p"
            }
            dir="auto"
          >
            <Words pieces={pieces} />
          </Tag>
        </div>
      );
    }
  }
  return (
    <div className="eulen-writer-change-body">
      {removed.map((block, index) => (
        <Removed key={`r${index}`}>
          <BlockView block={block} />
        </Removed>
      ))}
      {added.map((block, index) => (
        <Added key={`a${index}`}>
          <BlockView block={block} />
        </Added>
      ))}
    </div>
  );
}

/** A comparison of two versions with no decisions to make: a past version against the one before it. */
export function ComparisonView({ stretches }: { stretches: readonly Stretch[] }) {
  return (
    <div className="eulen-writer-surface eulen-writer-readonly" data-reading-text="">
      {stretches.map((stretch, index) =>
        stretch.kind === "same" ? (
          stretch.blocks.map((block, at) => <BlockView key={`${index}-${at}`} block={block} />)
        ) : (
          <ChangeView key={index} removed={stretch.hunk.removed} added={stretch.hunk.added} />
        ),
      )}
    </div>
  );
}
