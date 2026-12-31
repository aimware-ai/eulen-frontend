import type { ReactNode } from "react";
import {
  type Block,
  isBibliography,
  isCode,
  isDiagram,
  isHeading,
  isList,
  isMath,
  isParagraph,
  isTable,
  type Run,
} from "./content";
import { type WordPiece, wordChanges } from "./diff";
import { directionOfText } from "../answer/direction";
import { Formula } from "../answer/Formula";
import { Entries } from "./objects";
import type { KindViews } from "./views";
import { isolate } from "../../lib/i18n/isolate";
import { RetractedMark } from "../../components/source/Retracted";
import { useRetractedSources } from "./retracted";
import { useT } from "./words";

/**
 * A document's blocks drawn to read, not to edit (32-writer.md §4.4): what a suggestion and a past
 * version are shown with. The same semantic elements and the same styles as the editor, so a version
 * looks like the document it was; and, for a comparison, tracked changes in the convention every
 * word processor and every lawyer's redline uses: removed text struck through, added text underlined,
 * each also said in words to assistive technology and marked by more than color.
 */

/** `ends`: the run is the last of its reference, which a style can write in several. */
function RunView({ run, ends }: { run: Run; ends: boolean }) {
  const t = useT();
  const sources = useRetractedSources();
  const retracted = sources.has(run.citation?.chunk_id ?? "");
  let node: ReactNode = run.math ? <Formula tex={run.text} /> : run.text;
  if (run.bold) node = <strong>{node}</strong>;
  if (run.italic) node = <em>{node}</em>;
  if (run.citation) {
    const { quote, page } = run.citation;
    node = (
      <span className="eulen-writer-cited" data-retracted={retracted ? "" : undefined}>
        {node}
        {retracted ? <RetractedMark /> : null}
        <span className="eulen-visually-hidden">
          {page === null || page === undefined
            ? t("writer.cited", { quote: isolate(quote) })
            : t("writer.citedPage", { quote: isolate(quote), page: String(page) })}
        </span>
      </span>
    );
  }
  if (run.link) node = <span className="eulen-writer-link">{node}</span>;
  if (run.reference && ends && sources.has(run.reference)) {
    return (
      <>
        {node}
        <RetractedMark />
      </>
    );
  }
  return node;
}

function Runs({ runs }: { runs: readonly Run[] }) {
  return runs.map((run, index) => (
    <RunView key={index} run={run} ends={runs[index + 1]?.reference !== run.reference} />
  ));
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
  if (isTable(block)) {
    return (
      <div className="eulen-writer-table">
        <table
          dir={directionOfText(
            block.rows
              .map((row) => row.map((cell) => cell.map((run) => run.text).join("")).join(" "))
              .join(" "),
          )}
        >
          <tbody>
            {block.rows.map((row, index) => (
              <tr key={index}>
                {row.map((cell, column) =>
                  index === 0 && block.header !== false ? (
                    <th key={column} scope="col" dir="auto">
                      <Runs runs={cell} />
                    </th>
                  ) : (
                    <td key={column} dir="auto">
                      <Runs runs={cell} />
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  if (isCode(block)) {
    return (
      <pre className="eulen-writer-code" dir="ltr" translate="no">
        {block.text}
      </pre>
    );
  }
  if (isMath(block)) {
    return (
      <div className="eulen-writer-math">
        <Formula tex={block.tex} display />
      </div>
    );
  }
  if (isBibliography(block)) {
    return (
      <div className="eulen-writer-bibliography">
        <Entries entries={block.entries} />
      </div>
    );
  }
  return <p className="eulen-writer-muted">{t("writer.other")}</p>;
}

function hasFormula(runs: readonly Run[]): boolean {
  return runs.some((run) => run.math === true);
}

/** Whether a rewrite of this block reads as words changed: a table's or a formula's does not. */
function isWords(block: Block): boolean {
  if (isParagraph(block)) return !hasFormula(block.runs);
  if (isList(block)) return !block.items.some(hasFormula);
  return isHeading(block);
}

/** Removed words: struck through, and said. */
export function Removed({ children }: { children: ReactNode }) {
  const t = useT();
  return (
    <del className="eulen-writer-del">
      {/* Said, never seen, and never what the text around it takes its direction from (`bdi`). */}
      <bdi className="eulen-visually-hidden">{t("writer.review.removed")}</bdi>
      {children}
    </del>
  );
}

/** Added words: underlined, and said. */
export function Added({ children }: { children: ReactNode }) {
  const t = useT();
  return (
    <ins className="eulen-writer-ins">
      <bdi className="eulen-visually-hidden">{t("writer.review.added")}</bdi>
      {children}
    </ins>
  );
}

export function Words({ pieces }: { pieces: readonly WordPiece[] }) {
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
    replacement !== undefined &&
    isWords(only) &&
    isWords(replacement)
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

function Blocks({ units }: { units: Block[] }) {
  return units.map((block, index) => <BlockView key={index} block={block} />);
}

/** A document's blocks, drawn to read (`views.tsx`). */
export const DOC_VIEWS: KindViews<Block> = {
  reading: true,
  Same: Blocks,
  Units: Blocks,
  Change: ChangeView,
};
