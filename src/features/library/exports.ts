import { useIntl } from "react-intl";
import { useFollowedExport } from "../exports/follow";
import type { ReferenceFormat } from "./api";

/**
 * Exporting citations from the Library (25-library-architecture.md §7.5): one item's
 * (`subject_kind: "library_item"`) or a bibliography of several (`"library_items"`), asked for, followed
 * and downloaded as every export is (`features/exports/follow.ts`), in the Library's words.
 */

export type CitationSubject = { kind: "item"; id: string } | { kind: "items"; ids: string[] };

/** Asks for a citation file, follows it to its end, and downloads it, saying each step in one toast. */
export function useCitationExport(): (subject: CitationSubject, format: ReferenceFormat) => void {
  const intl = useIntl();
  const follow = useFollowedExport(intl);
  return (subject, format) =>
    follow({
      toastId: `library-export-${subject.kind === "item" ? subject.id : subject.ids.join(",")}-${format}`,
      body:
        subject.kind === "item"
          ? { subject_kind: "library_item", subject_id: subject.id, format }
          : { subject_kind: "library_items", subject_ids: subject.ids, format },
      words: {
        making: intl.formatMessage({ id: "library.export.making" }),
        done: intl.formatMessage({ id: "library.export.done" }),
        failed: intl.formatMessage({ id: "library.export.failed" }),
        expired: intl.formatMessage({ id: "library.export.expired" }),
        notMade: intl.formatMessage({ id: "library.export.notMade" }),
        tryAgain: intl.formatMessage({ id: "library.tryAgain" }),
      },
    });
}
