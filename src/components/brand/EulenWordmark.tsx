import "./brand.css";

/** The name is the same in every language (CLAUDE.md §1): it is never translated. */
const NAME = "Eulen";

/**
 * The name beside the mark (docs/design/16-brand.md §2.1): "Eulen" set in Newsreader, in Latin
 * letters in both languages. It is drawn beside a mark whose link or heading already names Eulen, so
 * it is left out of the accessible name rather than read twice.
 */
export function EulenWordmark() {
  return (
    <span className="eulen-wordmark" lang="en" dir="ltr" translate="no" aria-hidden="true">
      {NAME}
    </span>
  );
}
