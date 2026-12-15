import { createFileRoute, redirect } from "@tanstack/react-router";
import { ApiError, isAbortError } from "../lib/api";
import { logger } from "../lib/log/log";
import { councilSessionSchema, sessionPath } from "../features/council/api";

const log = logger("council", "redirect");

/**
 * A Council session's old address (D40), from an older notification or a bookmark: the session lives
 * in its thread now, so the link lands there, where its answer is. A session with no thread (asked
 * before Council was a Chat mode), or one this reader cannot read, lands in a new chat.
 */
export const Route = createFileRoute("/_app/council/$sessionId")({
  beforeLoad: async ({ context, params, abortController }) => {
    let threadId: string | null = null;
    try {
      const session = await context.api.request({
        method: "GET",
        path: sessionPath(params.sessionId),
        schema: councilSessionSchema,
        signal: abortController.signal,
      });
      threadId = session.thread_id;
    } catch (error) {
      if (isAbortError(error)) throw error;
      log.info("An old Council link could not be followed: {kind}", {
        kind: error instanceof ApiError ? error.kind : "unknown",
      });
    }
    // TanStack Router's redirects are thrown by design.
    // oxlint-disable-next-line typescript/only-throw-error
    throw threadId === null
      ? redirect({ to: "/", replace: true })
      : redirect({ to: "/chat/$threadId", params: { threadId }, replace: true });
  },
});
