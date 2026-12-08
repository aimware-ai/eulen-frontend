/**
 * The Library's kinds of item, and the three a student filters by (25-library-architecture.md §12, L3).
 * A module of its own, with nothing else, because the list's route validates its address with it, and a
 * route's validation is part of the route tree every page loads first.
 */

export const ITEM_KINDS = ["upload", "pinned_passage", "reference_import", "bookmark"] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

/** References and bookmarks are both references to the student. */
export const KIND_FILTERS = ["files", "passages", "references"] as const;
export type KindFilter = (typeof KIND_FILTERS)[number];

export const KINDS_OF: Readonly<Record<KindFilter, readonly ItemKind[]>> = {
  files: ["upload"],
  passages: ["pinned_passage"],
  references: ["reference_import", "bookmark"],
};

/** What the list asks the backend for: the search, the kind and the tag. */
export interface ItemsQuery {
  q: string;
  kind: KindFilter | null;
  tag: string | null;
}
