import { useQuery } from "@tanstack/react-query";
import type { TRange } from "platejs";
import type { PlateEditor } from "platejs/react";
import { useEffect, useMemo, useState } from "react";
import { useIntl } from "react-intl";
import { toast } from "../../components/toast/toast";
import { ApiError, useApiClient } from "../../lib/api";
import { failureToast } from "../chat/failures";
import { citeReferences, type CitationStyle } from "../library/api";
import type { CiteChoice } from "./CiteDialog";
import { type EditorValue, LIMITS } from "./content";
import { insertBibliography, insertReference, listReference } from "./insert";
import { bibliographyAt, languageOf, referencesIn, writeReferences } from "./references";
import { useT } from "./words";

/** How long an edit rests before the references are written again. */
const SETTLE_MS = 600;

/**
 * Keeps a document's references written in its style (32-writer.md §4.10): cited, moved or removed ones
 * renumber and relist the rest a moment after the edit, and a reference corrected in the Library is
 * corrected here when the document is next looked at.
 */
export function useReferences(editor: PlateEditor, value: EditorValue, readOnly: boolean) {
  const t = useT();
  const intl = useIntl();
  const client = useApiClient();
  const references = useMemo(() => referencesIn(value), [value]);
  const ids = [...references.cited, ...references.listed];
  const asked = JSON.stringify([ids, references.style, languageOf(value)]);
  const [settled, setSettled] = useState(asked);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(asked), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [asked]);

  const query = useQuery({
    queryKey: ["library", "citations", settled],
    queryFn: ({ signal }) => {
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- written by the line that made `asked`.
      const [wanted, style, language] = JSON.parse(settled) as [string[], CitationStyle, string];
      return citeReferences(client, wanted, style, language, signal);
    },
    enabled: !readOnly && settled === asked && ids.length > 0 && ids.length <= LIMITS.references,
  });
  const answer = query.data;
  const { hasBibliography } = references;
  useEffect(() => {
    if (readOnly || settled !== asked) return;
    const now = referencesIn(value);
    const wanted = [...now.cited, ...now.listed];
    if (wanted.length === 0) {
      if (hasBibliography) writeReferences(editor, [], [], now.style, false);
    } else if (answer !== undefined) {
      writeReferences(editor, wanted, answer, now.style, false);
    }
  }, [editor, value, readOnly, settled, asked, answer, hasBibliography]);

  const write = (wanted: readonly string[], style: CitationStyle) =>
    citeReferences(client, wanted, style, languageOf(value));

  /** Cites a reference where the caret was; answers what went wrong, in words, or null. */
  const cite = async (choice: CiteChoice, selection: TRange | null): Promise<string | null> => {
    if (!ids.includes(choice.id) && ids.length >= LIMITS.references) {
      return t("writer.cite.tooMany", { max: LIMITS.references });
    }
    try {
      const written = await write([choice.id], choice.style);
      const citation = written.find((each) => each.item_id === choice.id);
      if (citation === undefined) return t("writer.cite.gone");
      const runs = citation.entry.map(({ text, italic }) => ({
        text,
        ...(italic ? { italic: true } : {}),
      }));
      if (choice.listOnly) {
        if (bibliographyAt(editor) === null) {
          insertBibliography(editor, t("writer.bibliography.heading"), choice.style);
        }
        listReference(editor, { reference: choice.id, runs });
        return null;
      }
      if (selection !== null) editor.tf.select(selection);
      insertReference(
        editor,
        choice.id,
        citation.in_text.map(({ text, italic }) => ({
          text,
          ...(italic ? { italic: true } : {}),
          reference: choice.id,
        })),
        choice.style,
      );
      return null;
    } catch (error) {
      return error instanceof ApiError && error.serverMessage !== null
        ? error.serverMessage
        : t("writer.cite.failed");
    }
  };

  /** Writes every reference in another style, as one step the student can undo. */
  const setStyle = (style: CitationStyle) => {
    const toastId = "writer-citation-style";
    write(ids, style).then(
      (written) => {
        writeReferences(editor, ids, written, style, true);
        const kept = ids.length - written.length;
        if (kept > 0) {
          toast({ id: toastId, title: t("writer.cite.kept", { count: kept }) });
        }
      },
      (error: unknown) =>
        toast(
          failureToast(error, intl, t("writer.cite.styleFailed"), () => setStyle(style), toastId),
        ),
    );
  };

  return { references, cite, setStyle };
}
