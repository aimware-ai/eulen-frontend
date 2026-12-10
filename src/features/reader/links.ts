import { LinkService } from "@anaralabs/lector";

/**
 * Links inside a student's PDF (34-reader-architecture.md §8). The file is untrusted, so a link leaves
 * Eulen only to a web or mail address, always in a new tab that cannot reach back to this one
 * (`noopener noreferrer`). Any other scheme (`javascript:`, `file:`, `data:`, an app's own) is drawn as
 * text that goes nowhere. PDF.js already refuses most of them; this is the rule Eulen states itself.
 * Links to another place in the same file are PDF.js's and Lector's, and move the reader there.
 */

const SCHEMES = new Set(["https:", "http:", "mailto:"]);

/** `url` as an address a link may open, or null when it must not be followed. */
export function safeLinkAddress(url: string): string | null {
  try {
    const parsed = new URL(url);
    return SCHEMES.has(parsed.protocol) ? parsed.href : null;
  } catch {
    return null;
  }
}

/** Lector's link service, with Eulen's rule for links that leave the file. */
export class ReaderLinkService extends LinkService {
  override addLinkAttributes(link: HTMLAnchorElement, url: string): void {
    const address = safeLinkAddress(url);
    if (address === null) {
      link.removeAttribute("href");
      link.removeAttribute("target");
      return;
    }
    link.href = address;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  }
}
