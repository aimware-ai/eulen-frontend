import { type ReactNode, useCallback, useId } from "react";
import { useIntl } from "react-intl";
import type { MessageId } from "../lib/i18n/messages";

/** Translates a catalog key. Playground strings are always whole messages (CLAUDE.md §5). */
export function useT(): (id: MessageId) => string {
  const intl = useIntl();
  // Stable while the language stays the same, so callers can memoize on it.
  return useCallback((id: MessageId) => intl.formatMessage({ id }), [intl]);
}

interface SectionProps {
  id: string;
  title: MessageId;
  lead: MessageId;
  children: ReactNode;
}

/** One component's chapter in the playground, reachable at `#id`. */
export function Section({ id, title, lead, children }: SectionProps) {
  const t = useT();
  const headingId = `${id}-title`;
  return (
    <section id={id} className="pg-section" aria-labelledby={headingId}>
      <header className="pg-section-header">
        <h2 id={headingId}>{t(title)}</h2>
        <p>{t(lead)}</p>
      </header>
      <div className="pg-specimens">{children}</div>
    </section>
  );
}

interface SpecimenProps {
  title: MessageId;
  caption?: MessageId;
  /** `stack` lays rows out one under another; `row` (default) wraps items in one centered row. */
  layout?: "row" | "stack" | "start";
  children: ReactNode;
}

/** A titled canvas holding live examples. */
export function Specimen({ title, caption, layout = "row", children }: SpecimenProps) {
  const t = useT();
  const titleId = useId();
  return (
    <figure className="pg-specimen" aria-labelledby={titleId}>
      <figcaption className="pg-specimen-caption">
        <h3 id={titleId}>{t(title)}</h3>
        {caption ? <p>{t(caption)}</p> : null}
      </figcaption>
      <div className="pg-canvas" data-layout={layout}>
        {children}
      </div>
    </figure>
  );
}

/** A labeled line inside a stacked canvas. */
export function Row({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <div className="pg-row">
      {label ? <span className="pg-row-label">{label}</span> : null}
      <div className="pg-row-items">{children}</div>
    </div>
  );
}
