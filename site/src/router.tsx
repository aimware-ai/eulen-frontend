import { createMemoryHistory, createRouter } from "@tanstack/react-router";
import { localeOf, localePath, NOT_FOUND_PATH } from "./locales";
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

export function getRouter() {
  const history = notFoundHistory();
  return createRouter({
    routeTree,
    scrollRestoration: true,
    ...(history === undefined ? {} : { history }),
  });
}
