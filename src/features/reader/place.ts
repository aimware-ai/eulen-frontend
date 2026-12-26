import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useRef } from "react";
import { type ApiClient, useApiClient } from "../../lib/api";
import { z } from "../../lib/api/zod";
import type { FileKind } from "./file";
import { keepPage, lastPlace } from "./position";

/**
 * The student's place in a file, across their devices (34-reader-architecture.md §5, F4): the page they
 * were last on and when, kept on the server (`GET`/`PUT /v1/library/items/{id}/position`,
 * `/v1/attachments/{id}/position`), with this device's memory (`position.ts`) as the fallback while the
 * server cannot be reached. Last read wins: of the server's place and this device's, the later is where
 * the file opens, and the server keeps a write only if it is later than what it has.
 */

const placeSchema = z.object({
  page: z.number().int().positive().nullable(),
  read_at: z.string().nullable(),
});

export interface Place {
  page: number;
  /** When the student was on that page, in ms since the epoch. */
  at: number;
}

function path(kind: FileKind, id: string): string {
  const file = encodeURIComponent(id);
  return kind === "library"
    ? `/v1/library/items/${file}/position`
    : `/v1/attachments/${file}/position`;
}

function placeOf(answer: z.output<typeof placeSchema>): Place | null {
  if (answer.page === null || answer.read_at === null) return null;
  const at = Date.parse(answer.read_at);
  return Number.isFinite(at) ? { page: answer.page, at } : null;
}

/** How long opening a file waits for the server's place before it goes by this device's. */
const PLACE_WAIT_MS = 3000;

async function fetchPlace(
  client: ApiClient,
  kind: FileKind,
  id: string,
  signal: AbortSignal,
): Promise<Place | null> {
  const answer = await client.request({
    method: "GET",
    path: path(kind, id),
    schema: placeSchema,
    signal: AbortSignal.any([signal, AbortSignal.timeout(PLACE_WAIT_MS)]),
  });
  return placeOf(answer);
}

export function savePlace(client: ApiClient, kind: FileKind, id: string, place: Place) {
  return client
    .request({
      method: "PUT",
      path: path(kind, id),
      body: { page: place.page, read_at: new Date(place.at).toISOString() },
      schema: placeSchema,
      automatic: true,
    })
    .then(placeOf);
}

/** The later of two places, or whichever exists. */
export function laterPlace(a: Place | null, b: Place | null): Place | null {
  if (a === null) return b;
  if (b === null) return a;
  return b.at > a.at ? b : a;
}

/**
 * Where a file opens when the address names no page: the later of the server's place and this device's,
 * decided once as the file opens (the server is asked for at most `PLACE_WAIT_MS`; a server that cannot
 * be reached leaves this device's place). `settled` is false while it is decided.
 */
export function useOpeningPlace(
  kind: FileKind,
  id: string,
  userId: string | null,
  enabled: boolean,
): { settled: boolean; place: Place | null } {
  const client = useApiClient();
  const decided = useQuery({
    queryKey: ["reader", "place", kind, id, userId],
    queryFn: async ({ signal }) => {
      const local = userId === null ? null : lastPlace(userId, id);
      const fromServer = await fetchPlace(client, kind, id, signal).catch(() => null);
      return laterPlace(fromServer, local);
    },
    enabled: enabled && userId !== null,
    retry: false,
    // Decided once per opening: the place a file opened at does not move while it is read.
    staleTime: Number.POSITIVE_INFINITY,
    refetchOnWindowFocus: false,
    gcTime: 0,
  });
  if (!enabled || userId === null) return { settled: true, place: null };
  if (decided.isPending) return { settled: false, place: null };
  return { settled: true, place: decided.data ?? null };
}

/** At most one write of the place to the server in this long; the last waits, and goes when hidden. */
const SERVER_WRITE_MS = 10_000;

/**
 * Keeps the student's place: on this device at once, and on the server at most every
 * `SERVER_WRITE_MS` (the last place always goes, and goes at once when the page is hidden), where the
 * later one wins. The account's requests share one rate limit, so reading quickly never spends it.
 */
export function useKeepPlace(kind: FileKind, id: string, userId: string | null) {
  const client = useApiClient();
  const waiting = useRef<Place | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastSent = useRef(0);
  const send = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
    const place = waiting.current;
    if (place === null) return;
    waiting.current = null;
    lastSent.current = Date.now();
    // A failure (offline) leaves this device's place, the later one the next time the file opens.
    savePlace(client, kind, id, place).catch(() => undefined);
  }, [client, kind, id]);
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") send();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", send);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", send);
      send();
    };
  }, [send]);
  return useCallback(
    (page: number) => {
      if (userId === null) return;
      const place = { page, at: Date.now() };
      keepPage(userId, id, page, place.at);
      waiting.current = place;
      if (timer.current !== undefined) return;
      const wait = Math.max(0, lastSent.current + SERVER_WRITE_MS - Date.now());
      timer.current = setTimeout(send, wait);
    },
    [id, userId, send],
  );
}
