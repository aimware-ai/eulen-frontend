import type { IntlShape } from "react-intl";
import { ApiError } from "../../lib/api";
import type { MessageId } from "../../lib/i18n/messages";
import type { PictureProblem } from "./pictures";

/** What the student is told when changing their picture fails, and the reference to quote. */
export interface PictureFailure {
  message: string;
  /** The failing response's `X-Correlation-ID`, shown as a copyable reference (CLAUDE.md §4.3). */
  reference: string | null;
}

const BYTES_PER_MEGABYTE = 1_000_000;

/** A file refused before it was sent, from the limits the backend publishes. */
export function problemMessage(problem: PictureProblem, intl: IntlShape): string {
  return problem.kind === "type"
    ? intl.formatMessage({ id: "picture.error.type" })
    : intl.formatMessage(
        { id: "picture.error.size" },
        { size: problem.maxBytes / BYTES_PER_MEGABYTE },
      );
}

/** The catalog's copy for a failure the backend sent none for (FRONTEND_TECH_STACK.md §4.3). */
function fallback(error: ApiError, removing: boolean): MessageId {
  if (error.kind === "signed_out") return "picture.error.signedOut";
  if (error.kind === "network" || error.kind === "timeout") return "picture.error.network";
  switch (error.code) {
    case "picture_rejected":
      return "picture.error.type";
    case "picture_too_small":
      return "picture.error.tooSmall";
    case "pictures_unavailable":
      return "picture.error.unavailable";
    case "picture_suspended":
      return "picture.error.suspended";
    case "rate_limited":
      return "picture.error.rateLimited";
    default:
      return removing ? "picture.error.remove" : "picture.error.generic";
  }
}

/**
 * The words for a failed upload or removal: the backend's own copy, already in the account's language,
 * where it sent one; the catalog's otherwise, by code — never a raw code. A size refusal is worded with
 * the limit the backend reported.
 */
export function pictureFailure(
  error: unknown,
  intl: IntlShape,
  { removing = false }: { removing?: boolean } = {},
): PictureFailure {
  if (!(error instanceof ApiError)) {
    return {
      message: intl.formatMessage({
        id: removing ? "picture.error.remove" : "picture.error.generic",
      }),
      reference: null,
    };
  }
  if (error.serverMessage !== null) {
    return { message: error.serverMessage, reference: error.correlationId };
  }
  const maxBytes = error.details?.["max_bytes"];
  if (error.code === "picture_too_large" && typeof maxBytes === "number") {
    return {
      message: problemMessage({ kind: "size", maxBytes }, intl),
      reference: error.correlationId,
    };
  }
  return {
    message: intl.formatMessage({ id: fallback(error, removing) }),
    reference: error.correlationId,
  };
}
