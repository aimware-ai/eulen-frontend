import { createMemoryHistory, createRouter } from "@tanstack/react-router";
import { loadWords } from "./components/still-up/words-of";
import { localeOf, localeOfPath, localePath, NOT_FOUND_PATH } from "./locales";
import { routeTree } from "./routeTree.gen";

/**
 * The page the server answers a missing address with was pre-rendered at `NOT_FOUND_PATH`, and starts up
 * as that page whatever address was asked for: read from the address bar, it would match nothing it was
 * drawn as. Its links are plain ones, so nothing here ever moves that history.
 */
function notFoundHistory() {
  if (typeof document === "undefined") return undefined;
  const { dataset, lang } = document.documentElement;
  if (dataset.notFound === undefined) return undefined;
  const locale = lang === "en" ? "en" : (localeOf(lang) ?? "en");
  return createMemoryHistory({ initialEntries: [localePath(locale, NOT_FOUND_PATH)] });
}

/**
 * Home's words, in the language it is read in, before the page is brought to life. Its scenes wait for their
 * own code (still-up/later.tsx), and React would clear them if the page around them were still waiting for
 * its words. The pre-rendered pages are drawn from both languages. Words that can't be had are asked for
 * again by the page itself.
 */
async function homeWords(): Promise<void> {
  if (import.meta.env.SSR) {
    await Promise.all([loadWords("en"), loadWords("ar")]);
    return;
  }
  const path = window.location.pathname.replace(/(.)\/$/, "$1");
  const locale = localeOfPath(path);
  if (path === localePath(locale, "/")) await loadWords(locale).catch(() => undefined);
}

export async function getRouter() {
  await homeWords();
  const history = notFoundHistory();
  return createRouter({
    routeTree,
    scrollRestoration: true,
    ...(history === undefined ? {} : { history }),
  });
}
