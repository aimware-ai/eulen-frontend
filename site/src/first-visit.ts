/**
 * The language of a first visit (38-site-structure.md Q7, the founders' decision of 2026-12-20): Arabic
 * for a visitor in the Middle East, English elsewhere.
 *
 * - **Where it acts.** Only at the front door, `/`, the address people type, and only on this browser's
 *   first visit to the site. Any other address (a page, or `/ar`) was chosen by whoever linked it, and
 *   search engines are told about each language's address (`hreflang`), so those are never moved. After
 *   the first visit the visitor's own choice of language (the switch in the header and the footer) is
 *   never overridden.
 * - **How the place is known.** From the browser's own settings, nothing sent anywhere: its time zone,
 *   or the region of its first preferred language (`ar-SA`, `en-AE`). No address is looked up and no
 *   service is asked.
 * - **The Middle East** here is its Arab states, Egypt among them: where Arabic is the language.
 *
 * It runs as an inline script in the page's head (`__root.tsx`), before anything is drawn, so an
 * Arabic visitor never sees the English page first. The site's policy allows it by its hash, as every
 * inline script (`site/build-tools/server-artifacts.ts`). Storage that cannot be used leaves the visitor
 * where they are.
 */

/** This browser has visited the site: no first-visit choice is made again. */
export const VISITED_KEY = "eulen.site.visited";

/** The Arab states of the Middle East, by region code. */
export const MIDDLE_EAST_REGIONS: readonly string[] = [
  "AE",
  "BH",
  "EG",
  "IQ",
  "JO",
  "KW",
  "LB",
  "OM",
  "PS",
  "QA",
  "SA",
  "SY",
  "YE",
];

/** Their time zones (the IANA names browsers report). */
export const MIDDLE_EAST_TIME_ZONES: readonly string[] = [
  "Africa/Cairo",
  "Asia/Aden",
  "Asia/Amman",
  "Asia/Baghdad",
  "Asia/Bahrain",
  "Asia/Beirut",
  "Asia/Damascus",
  "Asia/Dubai",
  "Asia/Gaza",
  "Asia/Hebron",
  "Asia/Kuwait",
  "Asia/Muscat",
  "Asia/Qatar",
  "Asia/Riyadh",
];

/** The script itself, in plain script for any browser that runs the page. */
export const FIRST_VISIT_SCRIPT = `(function () {
  try {
    if (localStorage.getItem(${JSON.stringify(VISITED_KEY)}) !== null) return;
    localStorage.setItem(${JSON.stringify(VISITED_KEY)}, "1");
    if (location.pathname !== "/") return;
    var zones = ${JSON.stringify(MIDDLE_EAST_TIME_ZONES)};
    var regions = ${JSON.stringify(MIDDLE_EAST_REGIONS)};
    var zone = "";
    try {
      zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    } catch (e) {}
    var first = (navigator.languages && navigator.languages[0]) || navigator.language || "";
    var region = /-([a-z]{2})(?:-|$)/i.exec(String(first));
    var near = zones.indexOf(zone) >= 0 || (region !== null && regions.indexOf(region[1].toUpperCase()) >= 0);
    if (near) location.replace("/ar" + location.search + location.hash);
  } catch (e) {}
})();`;
