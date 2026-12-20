/**
 * Which conversation a visit shows (docs/design/39-site-hero-and-footer.md): exactly one, chosen at
 * random from the pool on the visit's first page, and the same one for the rest of the visit, its
 * reloads included, so it never changes under the visitor. A visit is the tab's session, which is what
 * `sessionStorage` keeps. The languages share one pool, conversation by conversation, so switching
 * language keeps the same kind of conversation.
 */

/** Where the visit's choice is kept. */
export const VISIT_KEY = "eulen.site.hero-conversation";

/** The part of `Storage` the choice needs, so it can be tested without a browser. */
export interface VisitStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/**
 * The visit's conversation, an index below `count`: the one already chosen for this visit, or a new
 * random one, kept. Where storage is refused (a private window that refuses it, a full quota), the
 * choice still holds for the page, and the next page chooses again.
 */
export function pickConversation(
  count: number,
  store: VisitStore | null,
  random: () => number = Math.random,
): number {
  if (!Number.isInteger(count) || count < 1) {
    throw new RangeError(`There is no conversation to choose among ${count}`);
  }
  let kept: string | null = null;
  try {
    kept = store?.getItem(VISIT_KEY) ?? null;
  } catch {
    kept = null;
  }
  // Only whole numbers written as digits: `Number("")` is 0, and an empty value chose nothing.
  const index = kept !== null && /^\d+$/.test(kept) ? Number(kept) : Number.NaN;
  if (Number.isInteger(index) && index >= 0 && index < count) return index;
  const chosen = Math.min(count - 1, Math.floor(random() * count));
  try {
    store?.setItem(VISIT_KEY, String(chosen));
  } catch {
    // Kept for this page only: the visitor still sees one conversation.
  }
  return chosen;
}
