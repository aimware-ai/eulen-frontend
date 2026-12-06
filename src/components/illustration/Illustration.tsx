import "./illustration.css";

/**
 * Eulen's approved illustrations (docs/design/illustrations/, 17-illustration.md), drawn inline so they
 * take their colors from the tokens and follow the appearance, contrast and forced colors (§3). The
 * drawings are the files' own, unchanged. Each is decorative: the words beside it carry the meaning
 * (WCAG 1.1.1). Only where there is nothing to read yet: empty states and media examples (§1).
 */

/** The mascot's silhouette, from docs/design/brand/source/eulen-character.svg (16-brand.md §2). */
const MASCOT =
  "M481.56,418.38c-10.43,34.4-11.65,63.62-21.83,97.36-6.73,22.31-17.91,45.86-37.22,59.81-16.84,12.16-37.51,16.18-57.92,12.29-24.3-4.64-47.65-20.03-65.51-36.71l-24.02-22.44c-30.89-28.86-69.79-41.57-111.68-42.5l-51.37-1.14c-25.87-.58-50.7-4.59-71.74-20.46C14.37,445.04,2.87,413.36.59,381.73c-2.26-31.25,2.1-62.34,11.55-92.27,17.26-54.71,47.53-104.43,87.44-145.46,10.15-10.43,22.89-22.56,29.74-34.79,8.61-15.36,4.47-29.01-1.89-43.99-6.34-14.94-14.13-37.36-9.82-53.24C119.89,3.55,127.04-.94,135.72.16c16.22,2.06,33.83,15.2,45.59,26.41,16.26,15.5,34.88,27.22,56.34,34.33,41.13,13.62,85.51,11.17,125.71-4.3,17.42-6.7,32.43-16.39,46.18-28.79,8.1-7.3,16.79-13.29,26.39-18.24,12.6-6.51,31.24-11.01,38.15,5.52,5.87,14.03,3.05,34.02-.85,48.54-1.96,7.28-3.73,14.18-4.54,21.69-2.46,22.86,5.5,36.43,17.25,54.48,18.19,27.92,29.6,50.75,34.18,84.53,3.05,22.47,2.77,44.74-.31,67.18-4.51,32.89-14.24,61.67-26.09,92.44-4.45,11.56-8.57,22.58-12.16,34.44Z";

export interface IllustrationProps {
  className?: string | undefined;
  /**
   * `cover` fills its box and crops the scene (a card's media); `contain` shows the whole scene (an
   * empty state). Default `cover`.
   */
  fit?: "cover" | "contain" | undefined;
}

function aspect(fit: IllustrationProps["fit"]) {
  return fit === "contain" ? "xMidYMid meet" : "xMidYMid slice";
}

/** start-conversation.svg: Eulen reading a page; one line carries a citation mark. */
export function StartConversationIllustration({ className, fit }: IllustrationProps) {
  return (
    <svg
      className={["eulen-illustration", className].filter(Boolean).join(" ")}
      viewBox="0 0 600 400"
      preserveAspectRatio={aspect(fit)}
      aria-hidden="true"
      focusable="false"
    >
      <ellipse className="eulen-ill-ground" cx="300" cy="372" rx="250" ry="22" />
      <g transform="rotate(4 330 210)">
        <rect className="eulen-ill-page" x="200" y="60" width="260" height="300" rx="14" />
        <rect className="eulen-ill-rule" x="236" y="112" width="170" height="8" rx="4" />
        <rect className="eulen-ill-rule" x="236" y="142" width="190" height="8" rx="4" />
        <rect className="eulen-ill-rule" x="236" y="172" width="150" height="8" rx="4" />
        <rect className="eulen-ill-ink" x="236" y="208" width="140" height="10" rx="5" />
        <rect className="eulen-ill-evidence" x="386" y="197" width="34" height="32" rx="8" />
        <rect className="eulen-ill-rule" x="236" y="250" width="180" height="8" rx="4" />
        <rect className="eulen-ill-rule" x="236" y="280" width="120" height="8" rx="4" />
      </g>
      <g transform="translate(80 196) scale(0.29)">
        <path className="eulen-ill-brand" d={MASCOT} />
        <path
          className="eulen-ill-eye"
          d="M278.97,247.31c-11.98,11.73,-30.47,10.8,-41.39,-1.49 -19.82,-22.32,-15.32,-65.27,5.33,-82.4 8.16,-6.77,18.8,-7.75,27.96,-2.42 6.9,4.02,12,9.99,15.64,17.34 8.19,16.55,9.19,35.95,2.57,53.23 -2.31,6.04,-5.42,11.15,-10.11,15.74 Z"
        />
        <path
          className="eulen-ill-eye"
          d="M405.44,247.65c-11.05,10.49,-27.68,10.56,-38.7,0.37 -5.65,-5.22,-9.31,-11.63,-11.77,-19.06 -5,-15.11,-4.16,-31.3,1.58,-46.13 2.81,-7.26,6.83,-13.71,12.55,-18.79 8.73,-7.77,20.7,-8.58,30.35,-2.05 5.65,3.82,10.02,8.92,13.28,15.18 8.67,16.68,9.89,36.4,3.29,53.99 -2.38,6.36,-5.58,11.72,-10.59,16.48 Z"
        />
      </g>
    </svg>
  );
}

/** empty-library.svg: Eulen beside an empty stack of pages, looking at it. */
export function EmptyLibraryIllustration({ className, fit }: IllustrationProps) {
  return (
    <svg
      className={["eulen-illustration", className].filter(Boolean).join(" ")}
      viewBox="0 0 600 400"
      preserveAspectRatio={aspect(fit)}
      aria-hidden="true"
      focusable="false"
    >
      <ellipse className="eulen-ill-ground" cx="300" cy="372" rx="250" ry="22" />
      <g transform="rotate(-3 370 290)">
        <rect className="eulen-ill-sheet" x="250" y="230" width="240" height="120" rx="14" />
      </g>
      <g transform="rotate(2 382 268)">
        <rect className="eulen-ill-page" x="262" y="208" width="240" height="120" rx="14" />
        <rect className="eulen-ill-rule" x="292" y="242" width="120" height="8" rx="4" />
        <rect className="eulen-ill-rule" x="292" y="266" width="170" height="8" rx="4" />
        <rect className="eulen-ill-rule" x="292" y="290" width="90" height="8" rx="4" />
      </g>
      <g transform="translate(70 150) scale(0.37)">
        <path className="eulen-ill-brand" d={MASCOT} />
        <path
          className="eulen-ill-eye"
          d="M274.97,273.31c-11.98,11.73,-30.47,10.8,-41.39,-1.49 -19.82,-22.32,-15.32,-65.27,5.33,-82.4 8.16,-6.77,18.8,-7.75,27.96,-2.42 6.9,4.02,12,9.99,15.64,17.34 8.19,16.55,9.19,35.95,2.57,53.23 -2.31,6.04,-5.42,11.15,-10.11,15.74 Z"
        />
        <path
          className="eulen-ill-eye"
          d="M401.44,273.65c-11.05,10.49,-27.68,10.56,-38.7,0.37 -5.65,-5.22,-9.31,-11.63,-11.77,-19.06 -5,-15.11,-4.16,-31.3,1.58,-46.13 2.81,-7.26,6.83,-13.71,12.55,-18.79 8.73,-7.77,20.7,-8.58,30.35,-2.05 5.65,3.82,10.02,8.92,13.28,15.18 8.67,16.68,9.89,36.4,3.29,53.99 -2.38,6.36,-5.58,11.72,-10.59,16.48 Z"
        />
      </g>
    </svg>
  );
}
