import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import type { IntlShape } from "react-intl";
import { useStore } from "zustand";
import { createStore, type StoreApi } from "zustand/vanilla";
import { ApiError, type ApiClient, isAbortError, useApiClient } from "../../lib/api";
import { type Auth, useAuth } from "../../lib/auth";
import { logger } from "../../lib/log/log";
import type { AcceptedType } from "../attachments/api";
import { type AttachmentFailure, failureWords } from "../attachments/failures";
import { failureOf, screenFile, transfer, TransferFailure } from "../attachments/transfer";
import { type LibraryItem, openUpload, updateItem } from "./api";
import { refreshLibrary, writeItem } from "./queries";

/**
 * Files on their way into the Library (25-library-architecture.md §8; 26-library.md §4.2). Each file is
 * checked before anything is sent, then taken by the shared `transfer` (hashed, opened with
 * `POST /v1/library/items/upload`, its bytes put to storage); two at a time, the rest waiting their
 * turn. The store holds only what the backend does not know yet (A §5). It belongs to one signed-in
 * account: it keeps going while the student uses the rest of Eulen, and stops on sign-out.
 */

const log = logger("library");

/** At most this many files travel at once. */
export const CONCURRENT_UPLOADS = 2;

export type UploadStage =
  | "waiting"
  | "hashing"
  | "opening"
  | "uploading"
  | "failed"
  /** The file was in the Library already: nothing new was made. */
  | "existing";

export interface LibraryUpload {
  localId: string;
  name: string;
  size: number;
  mime: string;
  stage: UploadStage;
  /** Bytes sent over the total while uploading, when known. */
  progress: number | null;
  failure: AttachmentFailure | null;
  /** The item, once the backend named it: the one already there for `existing`. */
  item: LibraryItem | null;
  /** The course page it was added from (46-courses.md), which it is filed under; null from the Library. */
  course: string | null;
  /**
   * For `existing` on a course's page: the course the file was in before, which it has now left unless
   * it is this one; null where it was in none.
   */
  previousCourse: string | null;
}

interface State {
  uploads: readonly LibraryUpload[];
}

export interface LibraryUploads {
  store: StoreApi<State>;
  /**
   * Checks and queues files; those refused before sending show why, in place. With `course`, each is
   * filed under that course.
   */
  add(files: readonly File[], accepted: readonly AcceptedType[], course?: string | null): void;
  /** Whether a failed file can be tried again: its bytes are still in this tab. */
  canRetry(localId: string): boolean;
  retry(localId: string): void;
  /** Stops a file on its way, or lets go of a settled one; it leaves the list. */
  remove(localId: string): void;
  /** Stops everything: the account signed out. */
  dispose(): void;
}

interface Held {
  file: File;
  digest: string | null;
  /** One key for every attempt to open this file, so a repeat is the same request. */
  key: string;
  controller: AbortController | null;
  /**
   * The course an existing file was in when it was first found, kept across attempts: a move whose
   * answer was lost is still told as a move when tried again.
   */
  found?: string | null;
}

export function createLibraryUploads({
  client,
  queryClient,
}: {
  client: ApiClient;
  queryClient: QueryClient;
}): LibraryUploads {
  const store = createStore<State>(() => ({ uploads: [] }));
  const held = new Map<string, Held>();
  let disposed = false;

  const write = (localId: string, change: Partial<LibraryUpload>) =>
    store.setState(({ uploads }) => ({
      uploads: uploads.map((each) => (each.localId === localId ? { ...each, ...change } : each)),
    }));

  const drop = (localId: string) => {
    held.get(localId)?.controller?.abort();
    held.delete(localId);
    store.setState(({ uploads }) => ({
      uploads: uploads.filter((each) => each.localId !== localId),
    }));
  };

  const running = () =>
    store
      .getState()
      .uploads.filter(
        (each) =>
          each.stage === "hashing" || each.stage === "opening" || each.stage === "uploading",
      ).length;

  /** Starts the next waiting files while fewer than `CONCURRENT_UPLOADS` travel. */
  function pump() {
    if (disposed) return;
    for (const upload of store.getState().uploads) {
      if (running() >= CONCURRENT_UPLOADS) return;
      if (upload.stage === "waiting") void run(upload.localId);
    }
  }

  async function run(localId: string) {
    const entry = held.get(localId);
    const upload = store.getState().uploads.find((each) => each.localId === localId);
    if (entry === undefined || upload === undefined) return;
    entry.controller?.abort();
    const controller = new AbortController();
    entry.controller = controller;
    const { signal } = controller;
    // Claims its place among the travelling files before anything awaits.
    write(localId, { stage: "hashing", progress: null, failure: null });

    // Written inside open, read after: a holder, so the compiler does not narrow it to its start.
    const opened: { item: (LibraryItem & { existing: boolean }) | null } = { item: null };
    try {
      await transfer({
        client,
        job: entry,
        open: async (digest, openSignal) => {
          const answer = await openUpload(
            client,
            {
              filename: upload.name,
              mime: upload.mime,
              bytes: upload.size,
              sha256: digest,
              ...(upload.course === null ? {} : { course_id: upload.course }),
            },
            entry.key,
            openSignal,
          );
          opened.item = answer;
          return {
            id: answer.id,
            upload:
              answer.upload === null
                ? null
                : {
                    url: answer.upload.url,
                    headers: { "Content-Type": answer.upload.content_type },
                  },
          };
        },
        onChange: (change) => {
          switch (change.stage) {
            case "hashing":
            case "opening":
              write(localId, { stage: change.stage, progress: null });
              break;
            case "uploading":
              write(localId, { stage: "uploading", progress: change.progress });
              break;
            case "opened":
            case "uploaded":
              break;
          }
        },
        signal,
      });
      const found = opened.item;
      if (found === null) return;
      if (entry.found === undefined) entry.found = found.course_id;
      // The same file already in the Library is answered as it is: filed here, it moves to this course.
      const item =
        found.existing && upload.course !== null && found.course_id !== upload.course
          ? {
              ...(await updateItem(client, found.id, { course_id: upload.course })),
              existing: true,
            }
          : found;
      held.delete(localId);
      if (item.existing) {
        write(localId, {
          stage: "existing",
          progress: null,
          item,
          previousCourse: entry.found ?? null,
        });
      } else {
        // The list shows it from here, reading, then ready (`useReadingItems`).
        drop(localId);
      }
      writeItem(queryClient, item);
      refreshLibrary(queryClient);
    } catch (error) {
      if (isAbortError(error) || signal.aborted) return;
      const failure = error instanceof TransferFailure ? error.failure : failureOf(error, false);
      const cause = error instanceof TransferFailure ? error.cause : error;
      log.info("A file did not reach the Library: {kind}", {
        kind: cause instanceof ApiError ? cause.kind : "other",
      });
      write(localId, { stage: "failed", progress: null, failure });
    } finally {
      if (entry.controller === controller) entry.controller = null;
      pump();
    }
  }

  return {
    store,
    add(files, accepted, course = null) {
      if (disposed || files.length === 0) return;
      const added: LibraryUpload[] = [];
      for (const file of files) {
        const { type, failure } = screenFile(file, accepted);
        const localId = crypto.randomUUID();
        added.push({
          localId,
          name: file.name,
          size: file.size,
          mime: type?.mime ?? (file.type || "application/octet-stream"),
          stage: failure === null ? "waiting" : "failed",
          progress: null,
          failure,
          item: null,
          course,
          previousCourse: null,
        });
        // A refused file is never sent, so its bytes are not kept.
        if (failure === null) {
          held.set(localId, { file, digest: null, key: crypto.randomUUID(), controller: null });
        }
      }
      store.setState(({ uploads }) => ({ uploads: [...uploads, ...added] }));
      pump();
    },
    canRetry: (localId) => held.has(localId),
    retry(localId) {
      if (!held.has(localId)) return;
      write(localId, { stage: "waiting", progress: null, failure: null });
      pump();
    },
    remove(localId) {
      drop(localId);
      pump();
    },
    dispose() {
      disposed = true;
      for (const entry of held.values()) entry.controller?.abort();
      held.clear();
      store.setState({ uploads: [] });
    },
  };
}

/** One set of uploads per signed-in account: its query cache is made once per account. */
const perAccount = new WeakMap<QueryClient, LibraryUploads>();

function uploadsFor(queryClient: QueryClient, client: ApiClient, auth: Auth): LibraryUploads {
  const known = perAccount.get(queryClient);
  if (known !== undefined) return known;
  const uploads = createLibraryUploads({ client, queryClient });
  perAccount.set(queryClient, uploads);
  const stop = auth.onSignOut(() => {
    stop();
    uploads.dispose();
    perAccount.delete(queryClient);
  });
  return uploads;
}

/** The account's files on their way into the Library. */
export function useLibraryUploads(): LibraryUploads {
  const queryClient = useQueryClient();
  const client = useApiClient();
  const auth = useAuth();
  return uploadsFor(queryClient, client, auth);
}

export function useUploadList(uploads: LibraryUploads): readonly LibraryUpload[] {
  return useStore(uploads.store, (state) => state.uploads);
}

/** The chip and words for each file on its way, in the Attachment chip's states. */
export function uploadItem(upload: LibraryUpload, intl: IntlShape, canRetry: boolean) {
  const status =
    upload.stage === "uploading"
      ? ("uploading" as const)
      : upload.stage === "failed"
        ? ("failed" as const)
        : upload.stage === "existing"
          ? ("ready" as const)
          : ("pending" as const);
  return {
    id: upload.localId,
    name: upload.name,
    size: upload.size,
    mime: upload.mime,
    status,
    progress: upload.progress,
    ...(upload.failure === null ? {} : { error: failureWords(upload.failure, intl) }),
    retryable: canRetry,
  };
}
