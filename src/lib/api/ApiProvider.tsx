import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createContext, type ReactNode, use } from "react";
import type { ApiClient } from "./client";

const ApiClientContext = createContext<ApiClient | null>(null);

/**
 * The query cache's defaults (FRONTEND_TECH_STACK.md §3.5). Queries are not retried by TanStack Query:
 * the API client already retries every transient failure by its own rules (`retry.ts`), and a second
 * loop on top would multiply them.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

/** Makes the API client and the query cache available to the feature hooks below it. */
export function ApiProvider({
  client,
  queryClient,
  children,
}: {
  client: ApiClient;
  queryClient: QueryClient;
  children: ReactNode;
}) {
  return (
    <ApiClientContext value={client}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </ApiClientContext>
  );
}

/** The API client the nearest `ApiProvider` holds. */
export function useApiClient(): ApiClient {
  const client = use(ApiClientContext);
  if (client === null) {
    throw new Error("useApiClient needs an <ApiProvider> above it.");
  }
  return client;
}
