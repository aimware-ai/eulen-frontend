import { use } from "react";
import type { SiteLocale } from "../../locales";
import type { StillUpWords } from "./words";

/** Each language's words, in a file of their own: a visitor is sent only the ones they read. */
const LOAD: Readonly<Record<SiteLocale, () => Promise<StillUpWords>>> = {
  en: async () => (await import("./words-en")).EN,
  ar: async () => (await import("./words-ar")).AR,
};

const loading = new Map<SiteLocale, Promise<void>>();
const here = new Map<SiteLocale, StillUpWords>();

/** Fetches Home's words in a language, once. */
export function loadWords(locale: SiteLocale): Promise<void> {
  let words = loading.get(locale);
  if (words === undefined) {
    words = LOAD[locale]().then(
      (loaded) => {
        here.set(locale, loaded);
      },
      (error: unknown) => {
        loading.delete(locale);
        throw error;
      },
    );
    loading.set(locale, words);
  }
  return words;
}

/** Home's words in a language: there already, since the page starts with them (router.tsx), or waited for. */
export function useWords(locale: SiteLocale): StillUpWords {
  if (!here.has(locale)) use(loadWords(locale));
  return here.get(locale)!;
}
