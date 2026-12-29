import { z } from "../../lib/api/zod";
import type { ApiClient } from "../../lib/api";

/**
 * Attachments, as `eulen-backend` serves them (`eulen/chat/attachment_router.py`): what may be attached,
 * opening an upload (which returns where to put the bytes), and reading one back while it is read.
 * The bytes never go through the API: they go to object storage at the presigned address the backend
 * signs (19-workspace-architecture.md §9.2).
 */

/** `AcceptedTypeResponse`: one type this deployment can read, its extensions and its cap. */
const acceptedTypeSchema = z.object({
  mime: z.string(),
  /** With their dot, as `.pdf`. */
  extensions: z.array(z.string()),
  max_bytes: z.number().int().positive(),
});
export type AcceptedType = z.output<typeof acceptedTypeSchema>;

/** `AttachmentCapabilities`: may be kept for the session, the backend says. */
export const attachmentCapabilitiesSchema = z.object({
  accepted: z.array(acceptedTypeSchema),
  max_per_message: z.number().int().positive(),
});
export type AttachmentCapabilities = z.output<typeof attachmentCapabilitiesSchema>;

/** `UploadInstruction`: where the bytes go, with the headers the signature covers. */
const uploadInstructionSchema = z.object({
  url: z.url(),
  method: z.string(),
  headers: z.record(z.string(), z.string()),
});

/**
 * `AttachmentResponse`. `upload` is present only on the `POST` that opens it, and null there when the
 * same bytes are already stored. `url` is a short-lived read address, only once it is ready.
 */
export const attachmentSchema = z.object({
  id: z.uuid(),
  filename: z.string(),
  mime: z.string(),
  bytes: z.number().int().positive(),
  /** `pending`, `processing`, `ready` or `failed`; a string, since the backend may add states. */
  ingest_status: z.string(),
  page_count: z.number().int().nullable().default(null),
  error_reason: z.string().nullable().default(null),
  upload: uploadInstructionSchema.nullable().default(null),
  url: z.url().nullable().default(null),
});
export type Attachment = z.output<typeof attachmentSchema>;

/** Where an attachment's reading has ended. */
export function isSettled(status: string): boolean {
  return status === "ready" || status === "failed";
}

function withSignal(signal: AbortSignal | undefined) {
  return signal === undefined ? {} : { signal };
}

export function fetchAttachmentCapabilities(
  client: ApiClient,
  signal?: AbortSignal,
): Promise<AttachmentCapabilities> {
  return client.request({
    method: "GET",
    path: "/v1/capabilities/attachments",
    schema: attachmentCapabilitiesSchema,
    ...withSignal(signal),
  });
}

export interface OpenAttachment {
  filename: string;
  mime: string;
  bytes: number;
  /** The file's SHA-256, lowercase hex: the object's key in storage is its digest. */
  sha256: string;
}

/**
 * Opens an upload: the backend checks the type and cap, admits the reading against the allowance (so
 * `window_exhausted` may come now), and says where to put the bytes. The same file opened again is the
 * same row (the backend answers by content address), so the request carries a key and may be retried.
 */
export function openAttachment(
  client: ApiClient,
  file: OpenAttachment,
  idempotencyKey: string,
  signal?: AbortSignal,
): Promise<Attachment> {
  return client.request({
    method: "POST",
    path: "/v1/attachments",
    body: file,
    schema: attachmentSchema,
    idempotencyKey,
    ...withSignal(signal),
  });
}

export function fetchAttachment(
  client: ApiClient,
  attachmentId: string,
  signal?: AbortSignal,
): Promise<Attachment> {
  return client.request({
    method: "GET",
    path: `/v1/attachments/${encodeURIComponent(attachmentId)}`,
    schema: attachmentSchema,
    ...withSignal(signal),
  });
}
