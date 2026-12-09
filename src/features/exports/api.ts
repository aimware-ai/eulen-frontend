import { z } from "../../lib/api/zod";
import type { ApiClient } from "../../lib/api";

/**
 * Exports, as `eulen-backend` serves them (`eulen/workspace/export_router.py`, `exports.py`): a file
 * rendered from something the student may read, asked for, rendered by a worker, then downloadable from
 * a link that expires. Chat exports reports only (`MessageResponse.report`, 20-chat.md C16); Council
 * exports a session's answer (30-council-and-tasks.md K8).
 */

/** The formats a report is rendered in (`exports.SUBJECT_FORMATS`, subject `message`). */
export type ReportFormat = "docx" | "pdf";

/** `ExportResponse`. Statuses: `pending`, `processing`, `ready`, `failed`, `expired`. */
export const exportSchema = z.object({
  id: z.uuid(),
  status: z.string(),
  error_reason: z.string().nullable().default(null),
  url: z.string().nullable().default(null),
  expires_at: z.string().nullable().default(null),
});
export type Export = z.output<typeof exportSchema>;

/** Whether an export has stopped changing on its own: ready to download, failed, or expired. */
export function isSettled(status: string): boolean {
  return status !== "pending" && status !== "processing";
}

/**
 * What can be exported from the workspace: a report in a conversation (`message`, 20-chat.md C16) and a
 * Council session's answer (`council_session`, 30-council-and-tasks.md K8), each as Word or PDF
 * (`exports.SUBJECT_FORMATS`).
 */
export interface ExportSubject {
  kind: "message" | "council_session";
  id: string;
}

/** Asks for a file of the subject. Refused at once, with its reason, when it could never be rendered. */
export function createExport(
  client: ApiClient,
  subject: ExportSubject,
  format: ReportFormat,
): Promise<Export> {
  return client.request({
    method: "POST",
    path: "/v1/exports",
    body: { subject_kind: subject.kind, subject_id: subject.id, format },
    schema: exportSchema,
  });
}

export function fetchExport(
  client: ApiClient,
  exportId: string,
  signal?: AbortSignal,
): Promise<Export> {
  return client.request({
    method: "GET",
    path: `/v1/exports/${encodeURIComponent(exportId)}`,
    schema: exportSchema,
    ...(signal === undefined ? {} : { signal }),
  });
}

/** Renders a failed or expired export again, under the same id. */
export function regenerateExport(client: ApiClient, exportId: string): Promise<Export> {
  return client.request({
    method: "POST",
    path: `/v1/exports/${encodeURIComponent(exportId)}/regenerate`,
    schema: exportSchema,
  });
}
