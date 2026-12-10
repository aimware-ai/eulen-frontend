import type { ComponentType } from "react";
import type { Stretch } from "./diff";

/**
 * How a kind's units are drawn to read, not to edit (31-writer-architecture.md §17.5): what a
 * suggestion under review, a past version and its changes are shown with. A document's blocks
 * (`BlocksView.tsx`), a deck's slides (`SlidesView.tsx`) and a spreadsheet's cells (`SheetView.tsx`).
 */
export interface KindViews<U> {
  /** Whether the units read as running text, in the reading roles (`[data-reading-text]`). */
  reading: boolean;
  /** Units both versions share, as they are. */
  Same: ComponentType<{ units: U[] }>;
  /** Units as they stand: a decided change's result, or a whole version. */
  Units: ComponentType<{ units: U[] }>;
  /** One change: the removed units struck through and the added ones underlined. */
  Change: ComponentType<{ removed: U[]; added: U[] }>;
}

/** A comparison of two versions with no decisions to make: a past version against the one before it. */
export function ComparisonView<U>({
  stretches,
  views,
}: {
  stretches: readonly Stretch<U>[];
  views: KindViews<U>;
}) {
  const { Same, Change } = views;
  return (
    <div
      className="eulen-writer-surface eulen-writer-readonly"
      data-reading-text={views.reading ? "" : undefined}
    >
      {stretches.map((stretch, index) =>
        stretch.kind === "same" ? (
          <Same key={index} units={stretch.units} />
        ) : (
          <Change key={index} removed={stretch.hunk.removed} added={stretch.hunk.added} />
        ),
      )}
    </div>
  );
}
