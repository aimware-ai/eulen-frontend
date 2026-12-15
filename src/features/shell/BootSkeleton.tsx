/**
 * The skeleton's label, in both languages: the page's own CSS shows the one in the page's language
 * (`index.html`). The same words as the static skeleton there, which renders before any message catalog
 * has loaded.
 */
const LABEL = { en: "Opening Eulen", ar: "جارٍ فتح Eulen" } as const;

/**
 * The boot skeleton as React draws it, while the stored session is read: the same markup and classes as
 * the static one in `index.html` (styled by its inline critical style), so the hand-over moves nothing.
 */
export function BootSkeleton() {
  return (
    <output className="boot" aria-busy="true">
      <span className="boot-label" lang="en">
        {LABEL.en}
      </span>
      <span className="boot-label" lang="ar">
        {LABEL.ar}
      </span>
      <span className="boot-bar" />
    </output>
  );
}
