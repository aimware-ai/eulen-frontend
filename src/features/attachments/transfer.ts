import {
  ApiError,
  type ApiClient,
  BACKGROUND_ROUNDS,
  backgroundDelay,
  isAbortError,
  wait,
} from "../../lib/api";
import type { AcceptedType } from "./api";
import type { AttachmentFailure } from "./failures";
import { hashFile, UnreadableFileError } from "./hash";

/**
 * Taking one file to the backend, whatever it is added to (a chat's draft, the Library): hashed off the
 * main thread, opened with the caller's request (which names the file by its SHA-256 and may refuse it),
 * then its bytes put to storage at the address the backend signed, with progress, when the backend does
 * not hold them already (19-workspace-architecture.md §9.2; 25-library-architecture.md §8).
 */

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

/**
 * Whether a file may be sent at all, decided before anything is: its type must be one the deployment
 * reads, and it must be neither empty nor over its type's cap ("disclosed, never discovered on
 * rejection"). Returns its accepted type, or why it is refused.
 */
export function screenFile(
  file: { name: string; type: string; size: number },
  accepted: readonly AcceptedType[],
):
  | { type: AcceptedType; failure: null }
  | { type: AcceptedType | null; failure: AttachmentFailure } {
  const type = acceptedTypeFor(file, accepted);
  if (type === null) return { type, failure: { kind: "not_accepted" } };
  if (file.size === 0) return { type, failure: { kind: "empty" } };
  if (file.size > type.max_bytes) {
    return { type, failure: { kind: "too_large", maxBytes: type.max_bytes } };
  }
  return { type, failure: null };
}

/** What went wrong, from where it went wrong: opening it, or sending its bytes. */
export function failureOf(error: unknown, uploading: boolean): AttachmentFailure {
  if (error instanceof UnreadableFileError) return { kind: "unreadable" };
  if (error instanceof ApiError) {
    if (error.kind === "network" || error.kind === "timeout") return { kind: "connection" };
    if (uploading) return { kind: "upload_failed" };
    return { kind: "refused", message: error.serverMessage, reference: error.correlationId };
  }
  return { kind: "upload_failed" };
}

/** What the backend answered when the file was opened: its id, and where to put the bytes, if needed. */
export interface Opened {
  id: string;
  upload: { url: string; headers: Record<string, string> } | null;
}

/** A file on its way. Its digest is kept once known, so a retry does not hash it again. */
export interface TransferJob {
  file: File;
  digest: string | null;
}

/** Where a file stands, as `transfer` reports it. */
export type TransferChange =
  | { stage: "hashing" }
  | { stage: "opening" }
  | { stage: "opened"; id: string }
  | { stage: "uploading"; progress: number | null }
  | { stage: "uploaded"; id: string };

/** A file that did not reach the backend, with why in the student's terms (`failures.ts`). */
export class TransferFailure extends Error {
  readonly failure: AttachmentFailure;

  constructor(failure: AttachmentFailure, cause: unknown) {
    super("A file did not reach the backend", { cause });
    this.name = "TransferFailure";
    this.failure = failure;
  }
}

/**
 * Opens a file as soon as there is room for it. An account may have only so many files on their way or
 * being read at once (`too_many_actions`), and one more than that waits for one of them to finish.
 */
async function openInTurn(open: () => Promise<Opened>, signal: AbortSignal): Promise<Opened> {
  for (let round = 0; ; round += 1) {
    try {
      return await open();
    } catch (error) {
      const full = error instanceof ApiError && error.code === "too_many_actions";
      if (!full || round === BACKGROUND_ROUNDS) throw error;
      await wait(backgroundDelay(round), signal);
    }
  }
}

/**
 * Takes `job.file` to the backend and resolves with the id the backend gave it. Rejects with a
 * `TransferFailure`, or with the abort reason when `signal` aborts (nothing to report then).
 */
export async function transfer({
  client,
  job,
  open,
  onChange,
  signal,
}: {
  client: ApiClient;
  job: TransferJob;
  open: (digest: string, signal: AbortSignal) => Promise<Opened>;
  onChange: (change: TransferChange) => void;
  signal: AbortSignal;
}): Promise<string> {
  let uploading = false;
  try {
    if (job.digest === null) {
      onChange({ stage: "hashing" });
      job.digest = await hashFile(job.file, signal);
    }
    const digest = job.digest;
    onChange({ stage: "opening" });
    const opened = await openInTurn(() => open(digest, signal), signal);
    onChange({ stage: "opened", id: opened.id });
    if (opened.upload !== null) {
      uploading = true;
      onChange({ stage: "uploading", progress: 0 });
      await client.putToStorage({
        url: opened.upload.url,
        headers: opened.upload.headers,
        body: job.file,
        onProgress: (sent, total) =>
          onChange({ stage: "uploading", progress: total > 0 ? sent / total : null }),
        signal,
      });
    }
    onChange({ stage: "uploaded", id: opened.id });
    return opened.id;
  } catch (error) {
    if (isAbortError(error) || signal.aborted) throw error;
    throw new TransferFailure(failureOf(error, uploading), error);
  }
}
