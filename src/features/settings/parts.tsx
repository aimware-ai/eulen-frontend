import { createContext, type ReactNode, use, useEffect, useId, useRef } from "react";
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
 * The fragment of the page's address (`memory` in `/settings#memory`, with or without its `#`), which
 * the Settings screen provides from the router; empty where nothing names a section.
 */
export const SettingsAddress = createContext("");

/**
 * Brings a section into view when the address names it (`/settings#memory`), once its content is
 * `ready`, so nothing still loading above or inside it moves it away again. Its heading takes focus, so
 * a keyboard or screen-reader user starts there too. Once per arrival at that address.
 */
function useAddressedSection(anchor: string | undefined, ready: boolean) {
  const hash = use(SettingsAddress);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const done = useRef<string | null>(null);
  const addressed = anchor !== undefined && hash.replace(/^#/, "") === anchor;
  useEffect(() => {
    if (!addressed) {
      done.current = null;
      return;
    }
    if (!ready || done.current === hash) return;
    done.current = hash;
    const heading = headingRef.current;
    if (heading === null) return;
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: "start" });
  }, [addressed, ready, hash]);
  return headingRef;
}

/**
 * One section of Settings (23-settings-account.md §3): its heading, a level-2 heading a screen reader
 * can jump to, an optional note under it, then its controls. A section with an `anchor` can be linked
 * to (`/settings#{anchor}`), and is brought into view once `ready`.
 */
export function SettingsSection({
  title,
  note,
  anchor,
  ready = true,
  children,
}: {
  title: string;
  note?: ReactNode;
  anchor?: string;
  ready?: boolean;
  children: ReactNode;
}) {
  const headingId = useId();
  const headingRef = useAddressedSection(anchor, ready);
  return (
    <section
      className="eulen-settings-section"
      aria-labelledby={headingId}
      {...(anchor === undefined ? {} : { id: anchor })}
    >
      <h2
        ref={headingRef}
        className="eulen-settings-heading"
        id={headingId}
        {...(anchor === undefined ? {} : { tabIndex: -1 })}
      >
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
