import { useIntl } from "react-intl";
import type { MessageId } from "./messages";

/** The words the Writer's screens share (32-writer.md §9, §10). */

export type T = (id: MessageId, values?: Record<string, string | number>) => string;

export function useT(): T {
  const intl = useIntl();
  return (id, values) => intl.formatMessage({ id }, values);
}

/** A document's kind, or null for a kind this app has no words for, which is then left unsaid. */
export function kindWords(t: T, kind: string): string | null {
  if (kind === "doc") return t("writer.kind.doc");
  if (kind === "sheet") return t("writer.kind.sheet");
  if (kind === "slides") return t("writer.kind.slides");
  return null;
}

/** A title isolated in its own direction inside a sentence of the interface's (`CLAUDE.md` §5). */
export function isolate(text: string): string {
  return `⁨${text}⁩`;
}
