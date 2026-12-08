import { type ReactNode, useId } from "react";
import { useIntl } from "react-intl";
import type { MessageId } from "../../lib/i18n/messages";
import "../shell/shell.css";
import "./settings.css";

const LRI = String.fromCodePoint(0x2066);
const PDI = String.fromCodePoint(0x2069);

/**
 * `text` kept left to right inside a sentence of either direction (LRI … PDI): an email address, whose
 * digits and punctuation an Arabic sentence would otherwise reorder (CLAUDE.md §5). A string, so it
 * also works where only text is taken, such as a dialog's title.
 */
export function ltr(text: string): string {
  return `${LRI}${text}${PDI}`;
}

/** `t(id, values)`, typed to the catalog. */
export function useT(): (id: MessageId, values?: Record<string, string | number>) => string {
  const intl = useIntl();
  return (id, values) => intl.formatMessage({ id }, values);
}

/**
 * One section of Settings (23-settings-account.md §3): its heading, a level-2 heading a screen reader
 * can jump to, an optional note under it, then its controls.
 */
export function SettingsSection({
  title,
  note,
  children,
}: {
  title: string;
  note?: ReactNode;
  children: ReactNode;
}) {
  const headingId = useId();
  return (
    <section className="eulen-settings-section" aria-labelledby={headingId}>
      <h2 className="eulen-settings-heading" id={headingId}>
        {title}
      </h2>
      {note === undefined ? null : <p className="eulen-settings-note">{note}</p>}
      {children}
    </section>
  );
}

/** A labelled value with its action beside it, wrapping under it when the line is short. */
export function SettingsRow({
  label,
  value,
  action,
}: {
  label: string;
  value: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="eulen-settings-row">
      <div className="eulen-settings-row-text">
        <span className="eulen-settings-row-label">{label}</span>
        <span className="eulen-settings-row-value">{value}</span>
      </div>
      {action === undefined ? null : <div className="eulen-settings-row-action">{action}</div>}
    </div>
  );
}
