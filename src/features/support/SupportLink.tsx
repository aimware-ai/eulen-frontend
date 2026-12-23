import "./support.css";

/**
 * Where a person at Eulen is written to, held here and nowhere else. `support` is anyone's: the Help
 * part of Settings (23-settings-account.md §4.8). `institutions` is an institution's administrator's:
 * renewing, more seats, a lost key list, or making someone else the administrator (36-institution.md
 * I13, I14, I22; the founders' decision of 2026-12-21). A student whose key is refused is sent to
 * whoever gave it to them, so nothing about keys names either.
 */
const ADDRESSES = {
  support: "support@eulen.ai",
  institutions: "institutions@eulen.ai",
} as const;

/**
 * An address as a link that opens the visitor's mail app. Left to right and isolated (`dir`), so it
 * reads whole inside Arabic text (CLAUDE.md §5).
 */
export function SupportLink({ desk }: { desk: keyof typeof ADDRESSES }) {
  const address = ADDRESSES[desk];
  return (
    <a className="eulen-support-link" href={`mailto:${address}`} dir="ltr">
      {address}
    </a>
  );
}
