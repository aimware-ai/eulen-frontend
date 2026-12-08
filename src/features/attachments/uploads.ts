import { ApiError, type ApiClient, isAbortError } from "../../lib/api";
import { logger } from "../../lib/log/log";
import type { DraftAttachment, DraftsStore } from "../drafts/store";
import { type AttachmentCapabilities, openAttachment } from "./api";
import type { AttachmentFailure } from "./failures";
import { failureOf, screenFile, transfer, TransferFailure } from "./transfer";

/**
 * Takes each file the student attaches to the backend (19-workspace-architecture.md §9.2): refused in
 * place when its type is not one the deployment reads or it is over its type's cap; otherwise taken by
 * `transfer` (hashed, opened with `POST /v1/attachments`, which may refuse it, `window_exhausted`, and
 * its bytes put to storage). Where each file stands is written into its draft; the bytes stay in this
 * tab's memory only, so a file can be tried again until the page goes away.
 */

const log = logger("attachments");

export interface Uploads {
  /**
   * Adds files to a draft and starts taking each to the backend. Files past the per-message maximum
   * are not added: it then returns that maximum, for the caller to say so; otherwise null.
   */
  attach(draftKey: string, files: readonly File[]): number | null;
  /** Whether a failed file can be tried again: its bytes are still in this tab. */
  canRetry(localId: string): boolean;
  /** Tries a failed file again from where it stopped. */
  retry(localId: string): void;
  /** Stops a file on its way and forgets it. Its draft drops it. */
  forget(localId: string): void;
  /** Stops every upload: the account signed out. */
  dispose(): void;
}

interface Held {
  file: File;
  /** One key for every attempt to open this file, so a repeat is the same request. */
  key: string;
  digest: string | null;
  controller: AbortController | null;
}

export function createUploads({
  client,
  drafts,
  capabilities,
  onUploaded,
}: {
  client: ApiClient;
  drafts: DraftsStore;
  capabilities: () => AttachmentCapabilities | undefined;
  /** The backend has the file (again, after a retry): its reading is looked at afresh. */
  onUploaded: (attachmentId: string) => void;
}): Uploads {
  const held = new Map<string, Held>();

  const write = (localId: string, change: Partial<DraftAttachment>) =>
    drafts.getState().updateAttachment(localId, (attachment) => ({ ...attachment, ...change }));

  const fail = (localId: string, failure: AttachmentFailure) =>
    write(localId, { stage: "failed", progress: null, failure });

  async function run(localId: string) {
    const entry = held.get(localId);
    if (entry === undefined) return;
    entry.controller?.abort();
    const controller = new AbortController();
    entry.controller = controller;
    const { signal } = controller;
    const attachment = Object.values(drafts.getState().drafts)
      .flatMap((draft) => draft.attachments)
      .find((each) => each.localId === localId);
    if (attachment === undefined) return;

    try {
      const id = await transfer({
        client,
        job: entry,
        open: (digest, openSignal) =>
          openAttachment(
            client,
            {
              filename: attachment.name,
              mime: attachment.mime,
              bytes: attachment.size,
              sha256: digest,
            },
            entry.key,
            openSignal,
          ),
        onChange: (change) => {
          switch (change.stage) {
            case "hashing":
            case "opening":
              write(localId, { stage: change.stage, progress: null, failure: null });
              break;
            case "opened":
              write(localId, { serverId: change.id });
              break;
            case "uploading":
              write(localId, { stage: "uploading", progress: change.progress });
              break;
            case "uploaded":
              write(localId, { stage: "uploaded", progress: null, failure: null });
              break;
          }
        },
        signal,
      });
      onUploaded(id);
    } catch (error) {
      if (isAbortError(error) || signal.aborted) return;
      const cause = error instanceof TransferFailure ? error.cause : error;
      log.info("An attachment did not reach the backend: {kind}", {
        kind: cause instanceof ApiError ? cause.kind : "other",
      });
      fail(localId, error instanceof TransferFailure ? error.failure : failureOf(error, false));
    } finally {
      if (entry.controller === controller) entry.controller = null;
    }
  }

  return {
    attach(draftKey, files) {
      const registry = capabilities();
      if (registry === undefined || files.length === 0) return null;
      const present = drafts.getState().drafts[draftKey]?.attachments.length ?? 0;
      const room = Math.max(0, registry.max_per_message - present);
      const added: DraftAttachment[] = [];
      for (const file of files.slice(0, room)) {
        const { type, failure } = screenFile(file, registry.accepted);
        const localId = crypto.randomUUID();
        added.push({
          localId,
          name: file.name,
          size: file.size,
          mime: type?.mime ?? (file.type || "application/octet-stream"),
          stage: failure === null ? "hashing" : "failed",
          progress: null,
          serverId: null,
          failure,
        });
        // A refused file is never sent, so its bytes are not kept.
        if (failure === null) {
          held.set(localId, { file, key: crypto.randomUUID(), digest: null, controller: null });
        }
      }
      drafts.getState().update(draftKey, (draft) => ({
        ...draft,
        attachments: [...draft.attachments, ...added],
      }));
      for (const attachment of added) {
        if (attachment.failure === null) void run(attachment.localId);
      }
      return files.length > room ? registry.max_per_message : null;
    },
    canRetry: (localId) => held.has(localId),
    retry(localId) {
      if (!held.has(localId)) return;
      void run(localId);
    },
    forget(localId) {
      held.get(localId)?.controller?.abort();
      held.delete(localId);
    },
    dispose() {
      for (const entry of held.values()) entry.controller?.abort();
      held.clear();
    },
  };
}
