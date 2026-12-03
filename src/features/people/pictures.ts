import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { AVATAR_PIXELS, type AvatarSize } from "../../components/avatar";
import { useApiClient } from "../../lib/api";
import { type Me, ME_KEY } from "../preferences";
import type { Member } from "../study-groups/api";
import {
  fetchPicture,
  fetchPictureCapabilities,
  type OwnPicture,
  type Picture,
  type PictureCapabilities,
  type PictureChange,
  removePicture,
  uploadPicture,
} from "./api";

export const CAPABILITIES_KEY = ["people", "picture-capabilities"] as const;
const PICTURE_KEY = ["people", "picture"] as const;
/** Where member lists are cached: `["study-groups", groupId, "members"]` (`features/study-groups`). */
const MEMBERS_SCOPE = ["study-groups"] as const;

/** How long a fetched picture stays in memory after nothing on the page shows it. */
const PICTURE_GC_MS = 30 * 60_000;

/**
 * The served size to ask for: the smallest at least as large as the avatar drawn in device pixels —
 * its size, the reader's text size (avatars are sized in rem) and the screen's density — else the
 * largest there is.
 */
export function servedSize(sizes: readonly number[], cssPixels: number, scale: number): number {
  const needed = cssPixels * scale;
  const sorted = sizes.toSorted((a, b) => a - b);
  return sorted.find((size) => size >= needed) ?? sorted[sorted.length - 1] ?? cssPixels;
}

function screenScale(): number {
  const root = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
  const text = Number.isFinite(root) && root > 0 ? root / 16 : 1;
  return text * (window.devicePixelRatio || 1);
}

/**
 * The picture cache keeps `blob:` addresses, and frees each one when its entry leaves the cache —
 * collected after nothing has shown it for `PICTURE_GC_MS`, or cleared at sign-out. One subscription
 * per query client, so every picture an app shows is freed by the same rule.
 */
const revoking = new WeakSet<QueryClient>();

function revokeWithTheCache(queryClient: QueryClient) {
  if (revoking.has(queryClient)) return;
  revoking.add(queryClient);
  queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== "removed") return;
    const [scope, kind] = event.query.queryKey;
    const url: unknown = event.query.state.data;
    if (scope === PICTURE_KEY[0] && kind === PICTURE_KEY[1] && typeof url === "string") {
      URL.revokeObjectURL(url);
    }
  });
}

/** What a picture upload may be and the sizes pictures are served at, from the backend. */
export function usePictureCapabilities(): PictureCapabilities | undefined {
  const client = useApiClient();
  const { data } = useQuery({
    queryKey: CAPABILITIES_KEY,
    queryFn: ({ signal }) => fetchPictureCapabilities(client, signal),
    staleTime: 60 * 60_000,
  });
  return data;
}

/**
 * A `blob:` address for `picture` at the size an avatar of `size` needs, or `undefined` while it loads,
 * when there is none, or when it cannot be fetched — and the avatar then shows initials. A picture id
 * names the same pixels for good, so what was fetched is never fetched again while it is cached.
 */
export function usePictureUrl(
  picture: Picture | null | undefined,
  size: AvatarSize,
): string | undefined {
  const client = useApiClient();
  const queryClient = useQueryClient();
  useEffect(() => revokeWithTheCache(queryClient), [queryClient]);
  const capabilities = usePictureCapabilities();
  const served =
    capabilities === undefined
      ? undefined
      : servedSize(capabilities.sizes, AVATAR_PIXELS[size], screenScale());
  const { data } = useQuery({
    queryKey: [...PICTURE_KEY, picture?.id ?? null, served ?? null],
    queryFn: async ({ signal }) => {
      if (picture == null || served === undefined) throw new Error("not enabled");
      return URL.createObjectURL(await fetchPicture(client, picture.id, served, signal));
    },
    enabled: picture != null && served !== undefined,
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: PICTURE_GC_MS,
  });
  return data;
}

/**
 * A person's picture changed under the viewer (`picture` on the presence stream): every cached place
 * that shows them takes the new one at once, the old picture's bytes leave the cache and its `blob:`
 * address is freed, and the person is read again. Nothing kept is shown after it: the next fetch of
 * the old id asks the backend, which no longer serves it.
 */
export function forgetPicture(queryClient: QueryClient, change: PictureChange) {
  const replaced = new Set<string>();
  const kept = change.picture?.id;
  queryClient.setQueryData<Me>(ME_KEY, (me) => {
    if (me === undefined || me.id !== change.user_id || me.picture === null) return me;
    if (me.picture.id === kept) return me;
    replaced.add(me.picture.id);
    // The account's own picture carries its source, which the event does not: none, or read again.
    return change.picture === null ? { ...me, picture: null } : me;
  });
  for (const [key, members] of queryClient.getQueriesData<Member[]>({ queryKey: MEMBERS_SCOPE })) {
    if (key[2] !== "members" || !Array.isArray(members)) continue;
    queryClient.setQueryData<Member[]>(
      key,
      members.map((member) => {
        if (member.user_id !== change.user_id || member.picture?.id === kept) return member;
        if (member.picture !== null) replaced.add(member.picture.id);
        return { ...member, picture: change.picture };
      }),
    );
  }
  for (const id of replaced) queryClient.removeQueries({ queryKey: [...PICTURE_KEY, id] });
  void queryClient.invalidateQueries({ queryKey: ME_KEY });
  void queryClient.invalidateQueries({ queryKey: MEMBERS_SCOPE });
}

function showOwnPicture(queryClient: QueryClient, picture: OwnPicture | null) {
  // The account itself is the shared `GET /v1/me` entry (`features/preferences`), so every place that
  // shows the student follows the new picture.
  queryClient.setQueryData<Me>(ME_KEY, (me) => (me === undefined ? me : { ...me, picture }));
}

/** Why a file is refused before it is sent, from the limits the backend publishes. */
export type PictureProblem = { kind: "type" } | { kind: "size"; maxBytes: number };

/**
 * The file checked against what the backend publishes, so a file it would refuse is refused at once,
 * without an upload. A file whose type the browser does not know is left to the backend, which decides
 * by its bytes anyway; so are its pixel dimensions.
 */
export function checkPicture(file: Blob, capabilities: PictureCapabilities): PictureProblem | null {
  if (file.type !== "" && !capabilities.accepted_types.includes(file.type)) return { kind: "type" };
  if (file.size > capabilities.max_bytes) return { kind: "size", maxBytes: capabilities.max_bytes };
  return null;
}

export interface PictureUpload {
  /** Sends `file`; resolves when it is the account's picture, rejects with an `ApiError` otherwise. */
  upload: (file: Blob) => Promise<OwnPicture | null>;
  /** The share of the file sent so far, from 0 to 1, while an upload is under way; else `null`. */
  progress: number | null;
  pending: boolean;
}

/** Uploading the account's picture, with its progress. The account's own profile follows the answer. */
export function useUploadPicture(): PictureUpload {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const [progress, setProgress] = useState<number | null>(null);
  const { mutateAsync, isPending } = useMutation({
    mutationFn: (file: Blob) =>
      uploadPicture(client, file, (sent, total) => setProgress(total > 0 ? sent / total : 0)),
    onSuccess: (picture) => showOwnPicture(queryClient, picture),
    onSettled: () => setProgress(null),
  });
  const upload = useCallback((file: Blob) => mutateAsync(file), [mutateAsync]);
  return { upload, progress, pending: isPending };
}

/** Removing the account's picture: resolves with the one shown now — the provider's, or none. */
export function useRemovePicture(): {
  remove: () => Promise<OwnPicture | null>;
  pending: boolean;
} {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const { mutateAsync, isPending } = useMutation({
    mutationFn: () => removePicture(client),
    onSuccess: (picture) => showOwnPicture(queryClient, picture),
  });
  const remove = useCallback(() => mutateAsync(), [mutateAsync]);
  return { remove, pending: isPending };
}
