/**
 * Where an institution's administrator asks Eulen for help: renewing, more seats, a lost key list, or
 * making someone else the administrator (36-institution.md I13, I14; founders' decision of 2026-12-12).
 * One address, held here and nowhere else; the messages name it with an `{email}` placeholder. Shown to
 * the administrator only: a student whose key is refused is sent to whoever gave it to them.
 */
export const SUPPORT_EMAIL = "support@eulen.ai";

/**
 * The address as a link that opens the visitor's mail app. Left to right and isolated (`dir`), so it
 * reads whole inside Arabic text (CLAUDE.md §5).
 */
export function SupportLink() {
  return (
    <a className="eulen-institution-support" href={`mailto:${SUPPORT_EMAIL}`} dir="ltr">
      {SUPPORT_EMAIL}
    </a>
  );
}
