/**
 * The versions of the Terms and the Privacy Policy, each named by the day it came or comes into force
 * (docs/design/54-site-legal-texts.md §9), oldest first. What each says is in `pages/legal-versions.ts`.
 */
export const LEGAL_DAYS = ["2026-12-26", "2027-02-08"] as const;
export type LegalDay = (typeof LEGAL_DAYS)[number];

/**
 * The version in force: what `/terms` and `/privacy` show and a person accepts at sign-up. It is the
 * backend's version in force too (`eulen-backend`, `eulen/accounts/consent.py`), and moves with it, on that
 * day and not before.
 */
export const DAY_IN_FORCE: LegalDay = "2026-12-26";

export const LEGAL_PATHS = ["/privacy", "/terms"] as const;
export type LegalPath = (typeof LEGAL_PATHS)[number];

export const isLegalDay = (day: string): day is LegalDay =>
  (LEGAL_DAYS as readonly string[]).includes(day);

/** One version's own address, which stays when another comes into force. */
export const versionPath = (path: LegalPath, day: LegalDay) => `${path}/${day}` as const;

/** A version's day as a date, read in UTC. */
export const dayOf = (day: LegalDay) => new Date(`${day}T00:00:00Z`);
