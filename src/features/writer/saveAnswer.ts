import type { QueryClient } from "@tanstack/react-query";
import type { ApiClient } from "../../lib/api";
import { documentSchema, type WriterDocument } from "./api";
import { DOCUMENTS_KEY } from "./queries";

/**
 * An answer kept as a new Writer document (32-writer.md §4.7): the backend copies its words, formulas,
 * diagrams and sources, so nothing is retyped and nothing is sent from here but which answer it is. The
 * backend takes no key for this, so it is never retried by the client (`createDocument`).
 */
export async function saveAnswer(
  client: ApiClient,
  queryClient: QueryClient,
  messageId: string,
): Promise<WriterDocument> {
  const saved = await client.request({
    method: "POST",
    path: "/v1/documents/from-message",
    body: { message_id: messageId },
    schema: documentSchema,
  });
  void queryClient.invalidateQueries({ queryKey: DOCUMENTS_KEY });
  return saved;
}
