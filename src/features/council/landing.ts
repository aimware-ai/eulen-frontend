import { type ApiClient, ApiError, isAbortError } from "../../lib/api";
import { logger } from "../../lib/log/log";
import { councilSessionSchema, sessionPath } from "./api";

const log = logger("council", "redirect");

/** Where an old Council address lands. */
export type CouncilLanding = { to: "/" } | { to: "/chat/$threadId"; params: { threadId: string } };

/**
 * Where a Council session's old address (`/council/$sessionId`, from an older notification or a
 * bookmark) lands since D40: the session's thread, where its answer is. A session with no thread (one
 * that failed or was stopped before Council was a Chat mode), or one this reader cannot read, lands in a
 * new chat. Leaving the page while it reads aborts it.
 */
export async function councilLanding(
  client: ApiClient,
  sessionId: string,
  signal?: AbortSignal,
): Promise<CouncilLanding> {
  try {
    const session = await client.request({
      method: "GET",
      path: sessionPath(sessionId),
      schema: councilSessionSchema,
      ...(signal === undefined ? {} : { signal }),
    });
    return session.thread_id === null
      ? { to: "/" }
      : { to: "/chat/$threadId", params: { threadId: session.thread_id } };
  } catch (error) {
    if (isAbortError(error)) throw error;
    log.info("An old Council link could not be followed: {kind}", {
      kind: error instanceof ApiError ? error.kind : "unknown",
    });
    return { to: "/" };
  }
}
