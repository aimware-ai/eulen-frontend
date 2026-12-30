import type { LegalWords } from "../components/legal/LegalText";
import { dayOf, LEGAL_DAYS, type LegalDay, type LegalPath } from "../legal-days";
import type { SiteLocale } from "../locales";
import { PRIVACY_POLICY_WORDS } from "./privacy-policy-words";
import { PRIVACY_UPDATED, PRIVACY_WORDS } from "./privacy-words";
import { TERMS_WORDS } from "./terms-words";

/*
 * What each version of the legal texts says (docs/design/54-site-legal-texts.md §9). The words files hold
 * the first version, 2026-12-26, and never change once published. A later version is the one before it with
 * the sentences below replaced, so every version stays readable and what changed can be read here.
 */

/** A sentence, or part of one, as the version before says it, and as this one does. */
interface Change {
  from: string;
  to: string;
}

type Document = LegalPath | "/privacy-and-security";

/**
 * 2027-02-08: Eulen searches the web unless the person turns that off, where before it did so only if they
 * turned it on (founder decision, 2026-12-31). Terms 11.1, Privacy Policy "Who receives it", and the same
 * sentence of Privacy and security.
 */
export const CHANGES: Record<
  Exclude<LegalDay, "2026-12-26">,
  Record<Document, Record<SiteLocale, readonly Change[]>>
> = {
  "2027-02-08": {
    "/terms": {
      en: [
        {
          from: "search the web if you turn that on,",
          to: "search the web unless you turn that off,",
        },
      ],
      ar: [{ from: "ويبحث في الويب إن فعّلت ذلك،", to: "ويبحث في الويب ما لم توقف ذلك،" }],
    },
    "/privacy": {
      en: [
        {
          from: "The web is searched only if you turn that on;",
          to: "The web is searched unless you turn that off;",
        },
      ],
      ar: [{ from: "ولا يُبحث في الويب إلا إذا فعّلت ذلك؛", to: "ويُبحث في الويب ما لم توقف ذلك؛" }],
    },
    "/privacy-and-security": {
      en: [
        {
          from: "I search the web only if you turn that on in Settings.",
          to: "I search the web unless you turn that off in Settings.",
        },
      ],
      ar: [
        {
          from: "ولا أبحث في الويب إلا إذا فعّلت ذلك في الإعدادات.",
          to: "وأبحث في الويب ما لم توقف ذلك في الإعدادات.",
        },
      ],
    },
  },
};

/** The same words with the changes made in every sentence they hold. Words are plain data. */
function changed<T>(words: T, changes: readonly Change[]): T {
  const made: T = JSON.parse(JSON.stringify(words), (_, value: unknown) =>
    typeof value === "string"
      ? changes.reduce((text, { from, to }) => text.replace(from, to), value)
      : value,
  );
  return made;
}

function wordsOf<T>(first: T, document: Document, locale: SiteLocale, day: LegalDay): T {
  return LEGAL_DAYS.slice(0, LEGAL_DAYS.indexOf(day) + 1).reduce(
    (words, version) =>
      version === "2026-12-26" ? words : changed(words, CHANGES[version][document][locale]),
    first,
  );
}

const FIRST = { "/privacy": PRIVACY_POLICY_WORDS, "/terms": TERMS_WORDS } as const;

/** What a legal text says in one version. */
export const legalWords = (path: LegalPath, locale: SiteLocale, day: LegalDay): LegalWords =>
  wordsOf(FIRST[path][locale], path, locale, day);

/** What Privacy and security says while one version is in force. */
export const privacyWords = (locale: SiteLocale, day: LegalDay) =>
  wordsOf(PRIVACY_WORDS[locale], "/privacy-and-security", locale, day);

/** When Privacy and security last changed: with the version in force, or on its own first day. */
export const privacyUpdated = (day: LegalDay) =>
  day === "2026-12-26" ? PRIVACY_UPDATED : dayOf(day);
