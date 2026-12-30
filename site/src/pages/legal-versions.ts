import type { LegalWords } from "../components/legal/LegalText";
import type { LegalDay, LegalPath } from "../legal-days";
import type { SiteLocale } from "../locales";
import { wordsOf } from "./legal-changes";
import { PRIVACY_POLICY_WORDS } from "./privacy-policy-words";
import { TERMS_WORDS } from "./terms-words";

const FIRST = { "/privacy": PRIVACY_POLICY_WORDS, "/terms": TERMS_WORDS } as const;

/** What a legal text says in one version (legal-changes.ts). */
export const legalWords = (path: LegalPath, locale: SiteLocale, day: LegalDay): LegalWords =>
  wordsOf(FIRST[path][locale], path, locale, day);
