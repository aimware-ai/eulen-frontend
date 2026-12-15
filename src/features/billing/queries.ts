import { useQuery } from "@tanstack/react-query";
import { useApiClient } from "../../lib/api";
import { fetchSeatFallback } from "./api";

/** `GET /v1/billing/seat-fallback`, read on the plan page only (doc 21 §4). */
export const SEAT_FALLBACK_KEY = ["billing", "seat-fallback"] as const;

export function useSeatFallback(enabled: boolean) {
  const client = useApiClient();
  return useQuery({
    queryKey: SEAT_FALLBACK_KEY,
    queryFn: ({ signal }) => fetchSeatFallback(client, signal),
    enabled,
  });
}
