import { dayOf, type LegalDay } from "../legal-days";
import type { SiteLocale } from "../locales";
import { wordsOf } from "./legal-changes";
import { PRIVACY_UPDATED, PRIVACY_WORDS } from "./privacy-words";

/* Apart from legal-versions.ts, so that this page does not load the legal texts it only links to. */

/** What Privacy and security says while one version of the legal texts is in force (legal-changes.ts). */
export const privacyWords = (locale: SiteLocale, day: LegalDay) =>
  wordsOf(PRIVACY_WORDS[locale], "/privacy-and-security", locale, day);

/** When Privacy and security last changed: with the version in force, or on its own first day. */
export const privacyUpdated = (day: LegalDay) =>
  day === "2026-12-26" ? PRIVACY_UPDATED : dayOf(day);
