import { type DraftScope, useStartAsking } from "../drafts";
import type { Card } from "./api";
import { useT } from "./words";

/** `text` as a Markdown quotation, every line of it. */
function quoted(text: string): string {
  return text
    .split(/\r?\n/)
    .map((line) => `> ${line}`)
    .join("\n");
}

/** What a question about a card is narrowed to: the file its answer is written in, while it opens. */
export function scopeOfCard(card: Pick<Card, "evidence">): DraftScope | null {
  const evidence = card.evidence;
  if (evidence === null || evidence.file === null) return null;
  return {
    kind: evidence.file.kind === "library_item" ? "library_item" : "attachment",
    items: [{ id: evidence.file.id, label: evidence.title ?? "" }],
  };
}

/**
 * Ask Eulen about a card (29-flashcards.md §4.8): the card goes into a new chat's draft as a quotation
 * after the question, narrowed to the file it came from. Offered only where the card is already
 * answered, so it never stands in for remembering; nothing is sent.
 */
export function useAskAboutCard(): (card: Card) => void {
  const t = useT();
  const ask = useStartAsking();
  return (card) =>
    ask(
      `${t("cards.ask.text")}\n\n${quoted(card.prompt)}\n>\n${quoted(card.answer)}\n`,
      scopeOfCard(card),
    );
}
