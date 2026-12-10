import { useQuery } from "@tanstack/react-query";
import { useCallback } from "react";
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
 * Where a file opens when the address names no page: the later of the server's place and this device's.
 * `settled` is false while the server is still asked (at most `PLACE_WAIT_MS`); a server that cannot be
 * reached leaves this device's place, which is sent on when it is the later one.
 */
export function useOpeningPlace(
  kind: FileKind,
  id: string,
  userId: string | null,
  enabled: boolean,
): { settled: boolean; place: Place | null } {
  const client = useApiClient();
  const server = useQuery({
    queryKey: ["reader", "place", kind, id],
    queryFn: ({ signal }) => fetchPlace(client, kind, id, signal),
    enabled: enabled && userId !== null,
    retry: false,
    // Read once per opening: the place a file opened at does not move while it is read.
    staleTime: Number.POSITIVE_INFINITY,
    refetchOnWindowFocus: false,
    gcTime: 0,
  });
  const local = userId === null ? null : lastPlace(userId, id);
  if (!enabled || userId === null) return { settled: true, place: null };
  if (server.isPending) return { settled: false, place: null };
  const fromServer = server.isError ? null : server.data;
  return { settled: true, place: laterPlace(fromServer, local) };
}

/** Keeps the student's place: on this device at once, and on the server, where the later one wins. */
export function useKeepPlace(kind: FileKind, id: string, userId: string | null) {
  const client = useApiClient();
  return useCallback(
    (page: number) => {
      if (userId === null) return;
      const place = { page, at: Date.now() };
      keepPage(userId, id, page, place.at);
      // A failure (offline) leaves this device's place, which is the later one the next time the file
      // opens, and is sent then.
      savePlace(client, kind, id, place).catch(() => undefined);
    },
    [client, kind, id, userId],
  );
}
