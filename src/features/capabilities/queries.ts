import { useQuery } from "@tanstack/react-query";
import { useApiClient } from "../../lib/api";
import { fetchCapabilities, fetchUsage } from "./api";

/** `GET /v1/capabilities`, read by the rail and the composer from this one key (doc 19 §6). */
export const CAPABILITIES_KEY = ["capabilities"] as const;

/** `GET /v1/usage`, replaced by each turn's `budget` event and read again when a turn ends. */
export const USAGE_KEY = ["usage"] as const;

/** A plan does not change under a student without a billing event, so it is read again rarely. */
const CAPABILITIES_STALE_MS = 10 * 60_000;

/** The plan's entitlements and the reasoning levels on offer. */
export function useCapabilities() {
  const client = useApiClient();
  return useQuery({
    queryKey: CAPABILITIES_KEY,
    queryFn: ({ signal }) => fetchCapabilities(client, signal),
    staleTime: CAPABILITIES_STALE_MS,
  });
}

/**
 * The free plan's one answer, as the backend counts it: `used` once a question has been answered, after
 * which neither asking nor adding a file is accepted; `null` on a paid plan, and until it is known.
 */
export function useFreeAnswer(): "unused" | "used" | null {
  const free = useUsage().data?.free_allowance ?? null;
  if (free === null) return null;
  return free.session_used ? "used" : "unused";
}

/** What is left in each pool. */
export function useUsage() {
  const client = useApiClient();
  return useQuery({
    queryKey: USAGE_KEY,
    queryFn: ({ signal }) => fetchUsage(client, signal),
  });
}
