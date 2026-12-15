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

/** What is left in each pool. */
export function useUsage() {
  const client = useApiClient();
  return useQuery({
    queryKey: USAGE_KEY,
    queryFn: ({ signal }) => fetchUsage(client, signal),
  });
}
