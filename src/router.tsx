import { createRouter, type RouterHistory } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

interface AppRouterOptions {
  /** Defaults to the browser's history; tests pass a memory history. */
  history?: RouterHistory;
}

export function createAppRouter({ history }: AppRouterOptions = {}) {
  return createRouter({
    routeTree,
    ...(history ? { history } : {}),
    // The router's built-in fallback renders untranslated English ("Not Found", CLAUDE.md §5).
    // Until the not-found screen is designed, an unknown address renders nothing.
    defaultNotFoundComponent: () => null,
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
