import type { Path, TElement } from "platejs";
import type { PlateEditor } from "platejs/react";
import type { CitationSpans, CitationStyle, WrittenCitation } from "../library/api";
import { CITATION_STYLES } from "../library/api";
import { typeOf } from "./closed";
import {
  type BibliographyElement,
  type BibliographyEntry,
  type EditorValue,
  type Inline,
  plain,
  type ReferenceElement,
  type Run,
} from "./content";
import { stableJson, unsetOrFalse } from "./kinds";
import { elementAs } from "./objects";

/**
 * A document's references (32-writer.md §4.10): which it cites, in the order it cites them, and what
 * their style writes for each, put where it belongs. The backend writes every citation and entry; this
 * only places them, so a reference cited, moved or removed renumbers and relists the rest.
 */

export const DEFAULT_STYLE: CitationStyle = "apa";

export function isCitationStyle(value: unknown): value is CitationStyle {
  return CITATION_STYLES.some((style) => style.id === value);
}

function inlinesIn(value: EditorValue): Inline[] {
  return value.flatMap((block): Inline[] => {
    if (block.type === "p" || block.type === "li") return block.children;
    if (block.type === "ul" || block.type === "ol") {
      return block.children.flatMap((item) => item.children);
    }
    if (block.type === "table") {
      return block.children.flatMap((row) => row.children.flatMap((cell) => cell.children));
    }
    return [];
  });
}

export interface DocumentReferences {
  /** The references cited in the text, each once, in the order first cited. */
  cited: string[];
  /** The references the student listed without citing them. */
  listed: string[];
  style: CitationStyle;
  hasBibliography: boolean;
}

/** What the document refers to, read from its text: the text is the only record there is of it. */
export function referencesIn(value: EditorValue): DocumentReferences {
  const cited = new Set<string>();
  const listed = new Set<string>();
  let style: string | undefined;
  let hasBibliography = false;
  for (const inline of inlinesIn(value)) {
    if (!("runs" in inline)) continue;
    cited.add(inline.reference);
    style ??= inline.style;
  }
  for (const block of value) {
    if (block.type !== "bibliography") continue;
    hasBibliography = true;
    style ??= block.style;
    for (const entry of block.entries) {
      if (entry.listed === true && !cited.has(entry.reference)) listed.add(entry.reference);
    }
  }
  return {
    cited: [...cited],
    listed: [...listed],
    style: isCitationStyle(style) ? style : DEFAULT_STYLE,
    hasBibliography,
  };
}

/** The language most of the document's letters are in, which decides whose references come first. */
export function languageOf(value: EditorValue): "ar" | "en" {
  const words = value
    .map((block) =>
      "children" in block && (block.type === "p" || /^h[123]$/.test(block.type))
        ? plain(elementAs<{ children: Inline[] }>(block).children)
        : "",
    )
    .join(" ");
  const arabic = words.match(/\p{Script=Arabic}/gu)?.length ?? 0;
  const latin = words.match(/\p{Script=Latin}/gu)?.length ?? 0;
  return arabic > latin ? "ar" : "en";
}

function runsOf(spans: CitationSpans, reference?: string): Run[] {
  return spans
    .filter((span) => span.text !== "")
    .map((span) => ({
      text: span.text,
      ...(span.italic ? { italic: true } : {}),
      ...(reference === undefined ? {} : { reference }),
    }));
}

const same = (a: unknown, b: unknown) =>
  stableJson(a, unsetOrFalse) === stableJson(b, unsetOrFalse);

/**
 * Writes the references as the style has them now, everywhere the document holds them. `ids` is what was
 * asked for, in the order asked. One that is no longer in the Library is not in the answer: the
 * document keeps what was written of it, at the end of the list, and in a numbered style it keeps a
 * number of its own, so no two references share one.
 *
 * `undoable` for what the student did (a style chosen). Bringing the rest up to date after an edit is
 * not a step of theirs, so Undo never stops at it.
 */
export function writeReferences(
  editor: PlateEditor,
  ids: readonly string[],
  answer: readonly WrittenCitation[],
  style: CitationStyle,
  undoable: boolean,
) {
  const written = new Map(answer.map((citation) => [citation.item_id, citation]));
  const numbered = answer.some((citation) => citation.number !== null);
  const numberOf = new Map(ids.map((id, index) => [id, index + 1]));
  const cite = (reference: string, runs: Run[]): Run[] => {
    const number = numberOf.get(reference);
    if (numbered && number !== undefined) return [{ text: `[${number}]`, reference }];
    const citation = written.get(reference);
    return citation === undefined ? runs : runsOf(citation.in_text, reference);
  };
  const entryOf = (reference: string, held: BibliographyEntry | undefined, listed: boolean) => {
    const citation = written.get(reference);
    const runs = citation === undefined ? held?.runs : runsOf(citation.entry);
    if (runs === undefined || runs.length === 0) return [];
    // One that left the Library keeps its words, without the number it had.
    const bare =
      citation === undefined
        ? runs
            .map((run, index) =>
              index === 0 ? { ...run, text: run.text.replace(/^\[\d+\] /, "") } : run,
            )
            .filter((run) => run.text !== "")
        : runs;
    const number = numbered ? numberOf.get(reference) : undefined;
    return [
      {
        reference,
        runs: number === undefined ? bare : [{ text: `[${number}] ` }, ...bare],
        ...(listed ? { listed: true } : {}),
      },
    ];
  };
  const order = numbered
    ? ids
    : [
        ...answer.map((citation) => citation.item_id),
        ...ids.filter((reference) => !written.has(reference)),
      ];

  const nodes = Array.from(
    editor.api.nodes<TElement>({
      at: [],
      match: (node) => {
        const type = typeOf(node);
        return type === "reference" || type === "bibliography";
      },
    }),
  );
  const apply = () => {
    editor.tf.withoutNormalizing(() => {
      for (const [node, path] of nodes) {
        if (typeOf(node) === "reference") {
          const element = elementAs<ReferenceElement>(node);
          const runs = cite(element.reference, element.runs);
          if (element.style !== style || !same(element.runs, runs)) {
            editor.tf.setNodes({ runs, style }, { at: path });
          }
          continue;
        }
        const element = elementAs<BibliographyElement>(node);
        const held = new Map(element.entries.map((entry) => [entry.reference, entry]));
        const entries = order.flatMap((reference) =>
          entryOf(reference, held.get(reference), held.get(reference)?.listed === true),
        );
        if (element.style !== style || !same(element.entries, entries)) {
          editor.tf.setNodes({ entries, style }, { at: path });
        }
      }
    });
  };
  if (undoable) apply();
  else editor.tf.withoutSaving(apply);
}

/** Where the document's bibliography is, if it has one. */
export function bibliographyAt(editor: PlateEditor): Path | null {
  const index = editor.children.findIndex((node) => typeOf(node) === "bibliography");
  return index < 0 ? null : [index];
}
