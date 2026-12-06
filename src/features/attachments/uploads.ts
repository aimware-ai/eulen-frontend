import { ApiError, type ApiClient, isAbortError } from "../../lib/api";
import { logger } from "../../lib/log/log";
import type { DraftAttachment, DraftsStore } from "../drafts/store";
import { type AcceptedType, type AttachmentCapabilities, openAttachment } from "./api";
import type { AttachmentFailure } from "./failures";
import { hashFile, UnreadableFileError } from "./hash";

/**
 * Takes each file the student attaches to the backend (19-workspace-architecture.md §9.2): refused in
 * place when its type is not one the deployment reads or it is over its type's cap; otherwise hashed
 * off the main thread, opened with `POST /v1/attachments` (which may refuse it, `window_exhausted`), and
 * its bytes put to storage at the address the backend signed, with progress. Where each file stands is
 * written into its draft; the bytes stay in this tab's memory only, so a file can be tried again until
 * the page goes away.
 */

const log = logger("attachments");

/** The accepted type a file is, by its declared type, else by its extension; or none. */
export function acceptedTypeFor(
  file: { name: string; type: string },
  accepted: readonly AcceptedType[],
): AcceptedType | null {
  const declared = file.type.split(";", 1)[0]?.trim().toLowerCase() ?? "";
  const byType = accepted.find((entry) => entry.mime === declared);
  if (byType !== undefined) return byType;
  const dot = file.name.lastIndexOf(".");
  if (dot < 0) return null;
  const extension = file.name.slice(dot).toLowerCase();
  return accepted.find((entry) => entry.extensions.includes(extension)) ?? null;
}

/** The file picker's `accept`: every type and extension the deployment reads. */
export function pickerAccept(accepted: readonly AcceptedType[]): string {
  return [...new Set(accepted.flatMap((entry) => [entry.mime, ...entry.extensions]))].join(",");
}

/** What went wrong, from where it went wrong: opening it, or sending its bytes. */
function failureOf(error: unknown, uploading: boolean): AttachmentFailure {
  if (error instanceof UnreadableFileError) return { kind: "unreadable" };
  if (error instanceof ApiError) {
    if (error.kind === "network" || error.kind === "timeout") return { kind: "connection" };
    if (uploading) return { kind: "upload_failed" };
    return { kind: "refused", message: error.serverMessage, reference: error.correlationId };
  }
  return { kind: "upload_failed" };
}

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

    let uploading = false;
    try {
      if (entry.digest === null) {
        write(localId, { stage: "hashing", progress: null, failure: null });
        entry.digest = await hashFile(entry.file, signal);
      }
      write(localId, { stage: "opening", progress: null, failure: null });
      const opened = await openAttachment(
        client,
        {
          filename: attachment.name,
          mime: attachment.mime,
          bytes: attachment.size,
          sha256: entry.digest,
        },
        entry.key,
        signal,
      );
      write(localId, { serverId: opened.id });
      if (opened.upload !== null) {
        uploading = true;
        write(localId, { stage: "uploading", progress: 0 });
        await client.putToStorage({
          url: opened.upload.url,
          headers: opened.upload.headers,
          body: entry.file,
          onProgress: (sent, total) =>
            write(localId, { progress: total > 0 ? sent / total : null }),
          signal,
        });
      }
      write(localId, { stage: "uploaded", progress: null, failure: null });
      onUploaded(opened.id);
    } catch (error) {
      if (isAbortError(error) || signal.aborted) return;
      log.info("An attachment did not reach the backend: {kind}", {
        kind: error instanceof ApiError ? error.kind : "other",
      });
      fail(localId, failureOf(error, uploading));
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
        const type = acceptedTypeFor(file, registry.accepted);
        const localId = crypto.randomUUID();
        const failure: AttachmentFailure | null =
          type === null
            ? { kind: "not_accepted" }
            : file.size === 0
              ? { kind: "empty" }
              : file.size > type.max_bytes
                ? { kind: "too_large", maxBytes: type.max_bytes }
                : null;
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
