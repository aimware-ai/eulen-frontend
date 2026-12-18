import { useLayoutEffect, useRef, useState } from "react";
import "./brand.css";

/** The small version's drawing (rand/eulen-mark-small.svg), for 28 px and below, copied unchanged. */
const SMALL =
  "M481.56,418.38c-10.43,34.4-11.65,63.62-21.83,97.36-6.73,22.31-17.91,45.86-37.22,59.81-16.84,12.16-37.51,16.18-57.92,12.29-24.3-4.64-47.65-20.03-65.51-36.71l-24.02-22.44c-30.89-28.86-69.79-41.57-111.68-42.5l-51.37-1.14c-25.87-.58-50.7-4.59-71.74-20.46C14.37,445.04,2.87,413.36.59,381.73c-2.26-31.25,2.1-62.34,11.55-92.27,17.26-54.71,47.53-104.43,87.44-145.46,10.15-10.43,22.89-22.56,29.74-34.79,8.61-15.36,4.47-29.01-1.89-43.99-6.34-14.94-14.13-37.36-9.82-53.24C119.89,3.55,127.04-.94,135.72.16c16.22,2.06,33.83,15.2,45.59,26.41,16.26,15.5,34.88,27.22,56.34,34.33,41.13,13.62,85.51,11.17,125.71-4.3,17.42-6.7,32.43-16.39,46.18-28.79,8.1-7.3,16.79-13.29,26.39-18.24,12.6-6.51,31.24-11.01,38.15,5.52,5.87,14.03,3.05,34.02-.85,48.54-1.96,7.28-3.73,14.18-4.54,21.69-2.46,22.86,5.5,36.43,17.25,54.48,18.19,27.92,29.6,50.75,34.18,84.53,3.05,22.47,2.77,44.74-.31,67.18-4.51,32.89-14.24,61.67-26.09,92.44-4.45,11.56-8.57,22.58-12.16,34.44ZM198.8,184.9A27.3,27.3 0 0 1 253.4,184.9V260.3A27.3,27.3 0 0 1 198.8,260.3ZM331.7,184.9A27.3,27.3 0 0 1 386.3,184.9V260.3A27.3,27.3 0 0 1 331.7,260.3Z";

/** The standard version's drawing (rand/eulen-mark.svg), above 28 px, copied unchanged. */
const STANDARD =
  "M481.56,418.38c-10.43,34.4-11.65,63.62-21.83,97.36-6.73,22.31-17.91,45.86-37.22,59.81-16.84,12.16-37.51,16.18-57.92,12.29-24.3-4.64-47.65-20.03-65.51-36.71l-24.02-22.44c-30.89-28.86-69.79-41.57-111.68-42.5l-51.37-1.14c-25.87-.58-50.7-4.59-71.74-20.46C14.37,445.04,2.87,413.36.59,381.73c-2.26-31.25,2.1-62.34,11.55-92.27,17.26-54.71,47.53-104.43,87.44-145.46,10.15-10.43,22.89-22.56,29.74-34.79,8.61-15.36,4.47-29.01-1.89-43.99-6.34-14.94-14.13-37.36-9.82-53.24C119.89,3.55,127.04-.94,135.72.16c16.22,2.06,33.83,15.2,45.59,26.41,16.26,15.5,34.88,27.22,56.34,34.33,41.13,13.62,85.51,11.17,125.71-4.3,17.42-6.7,32.43-16.39,46.18-28.79,8.1-7.3,16.79-13.29,26.39-18.24,12.6-6.51,31.24-11.01,38.15,5.52,5.87,14.03,3.05,34.02-.85,48.54-1.96,7.28-3.73,14.18-4.54,21.69-2.46,22.86,5.5,36.43,17.25,54.48,18.19,27.92,29.6,50.75,34.18,84.53,3.05,22.47,2.77,44.74-.31,67.18-4.51,32.89-14.24,61.67-26.09,92.44-4.45,11.56-8.57,22.58-12.16,34.44ZM205.58,190.12A23.52,23.52 0 0 1 252.62,190.12V255.08A23.52,23.52 0 0 1 205.58,255.08ZM332.48,190.12A23.52,23.52 0 0 1 379.52,190.12V255.08A23.52,23.52 0 0 1 332.48,255.08Z";

/** Where the small version gives way to the standard one (16-brand.md §3), in CSS pixels. */
const SMALL_UP_TO = 28;

/** The version of the mark for a height it is drawn at, in CSS pixels (16-brand.md §3). */
export function markVersion(height: number): "small" | "standard" {
  return height > SMALL_UP_TO ? "standard" : "small";
}

/**
 * Eulen's mark, the founders' mascot (docs/design/16-brand.md), drawn inline so it takes the page's
 * own appearance: Royal Blue on light, the lighter blues on dark and dark with more contrast, and the
 * system text color under forced colors, all through `--color-brand` (brand.css). The small version
 * where it is drawn at 28 px or less, as the app frame draws it at the default text size; the standard
 * one above, as at larger text sizes, measured as drawn so the choice follows the reader's text size.
 * Decorative: whatever holds it names it.
 */
export function EulenMark({ className }: { className?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const [version, setVersion] = useState<"small" | "standard">("small");
  useLayoutEffect(() => {
    const mark = ref.current;
    if (mark === null || typeof ResizeObserver === "undefined") return undefined;
    // Read before the frame is painted, so a mark drawn large never shows the small version first.
    const observer = new ResizeObserver(([entry]) => {
      if (entry !== undefined) setVersion(markVersion(entry.contentRect.height));
    });
    observer.observe(mark);
    return () => observer.disconnect();
  }, []);
  return (
    <svg
      ref={ref}
      className={className === undefined ? "eulen-mark" : `eulen-mark ${className}`}
      viewBox="0 0 522.27 589.27"
      aria-hidden="true"
      focusable="false"
      data-version={version}
    >
      <path fillRule="evenodd" d={version === "standard" ? STANDARD : SMALL} />
    </svg>
  );
}
