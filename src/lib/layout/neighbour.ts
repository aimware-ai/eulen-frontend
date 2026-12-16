/**
 * The link of the row after this one, else of the one before it: where focus goes when a row leaves its
 * list (deleted, ended, left), so the keyboard keeps its place there (WCAG 2.4.3). Found before the row
 * leaves, while its siblings can still be read from it.
 */
export function neighbourLink(row: Element | null | undefined): HTMLElement | null {
  return (
    row?.nextElementSibling?.querySelector<HTMLElement>("a[href]") ??
    row?.previousElementSibling?.querySelector<HTMLElement>("a[href]") ??
    null
  );
}
