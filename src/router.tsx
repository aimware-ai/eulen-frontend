import { createRouter, type RouterHistory } from "@tanstack/react-router";
import type { RouterContext } from "./routes/__root";
import { routeTree } from "./routeTree.gen";

interface AppRouterOptions {
  /** What every route can reach: the sign-in layer and the API client (`main.tsx` builds them). */
  context: RouterContext;
  /** Defaults to the browser's history; tests pass a memory history. */
  history?: RouterHistory;
}

export function createAppRouter({ context, history }: AppRouterOptions) {
  return createRouter({
    routeTree,
    context,
    ...(history ? { history } : {}),
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
