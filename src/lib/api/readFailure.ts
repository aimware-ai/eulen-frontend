import { ApiError } from "./errors";

/**
 * Why a read has nothing to show, or null. A refresh that fails (a dropped connection, a poll that
 * times out) leaves what was read before on screen, with whatever the student was doing in it: only a
 * read that never succeeded, or one the backend answers is gone, shows its failure.
 */
export function readFailure(query: { data: unknown; error: Error | null }): Error | null {
  const { data, error } = query;
  const gone = error instanceof ApiError && error.code === "not_found";
  return data === undefined || gone ? error : null;
}
