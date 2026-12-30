import type { IntlShape } from "react-intl";
import { formatFileSize } from "../../components/attachment";
import type { MessageId } from "../../lib/i18n/messages";

/**
 * Why an attachment will not be read, in the student's words (19-workspace-architecture.md §9.2: every
 * failure reason has words). Two sources: the backend's `error_reason` once it has the file
 * (`IngestErrorReason`, eulen-backend `knowledge/ingestion/upload.py`), and what the composer itself
 * refused or could not do before the backend had it.
 */

/** Each `IngestErrorReason` code. An unknown code gets the general words, never the code itself. */
const REASONS: Readonly<Record<string, MessageId>> = {
  digest_mismatch: "attachment.error.changed",
  type_rejected: "attachment.error.typeRejected",
  not_sanitisable: "attachment.error.unsafe",
  parse_failed: "attachment.error.unreadable",
  route_unavailable: "attachment.error.typeUnavailable",
  no_content: "attachment.error.noContent",
  upload_not_received: "attachment.error.notReceived",
  not_dispatched: "attachment.error.notStarted",
  insufficient_credits: "attachment.error.limit",
  interrupted: "attachment.error.interrupted",
};

/**
 * The reasons a second try can change: the bytes did not arrive, or the reading never started or stopped
 * part-way. The others are about the file itself, or about the usage limit (`insufficient_credits`):
 * the same file meets that limit again, and on the free plan the limit never lifts.
 */
const RETRYABLE_REASONS: ReadonlySet<string> = new Set([
  "upload_not_received",
  "not_dispatched",
  "interrupted",
]);

export function isRetryableReason(reason: string | null): boolean {
  return reason !== null && RETRYABLE_REASONS.has(reason);
}

export function reasonWords(reason: string | null, intl: IntlShape): string {
  const id = reason === null ? undefined : REASONS[reason];
  return intl.formatMessage({ id: id ?? "attachment.error.generic" });
}

/** What the composer refused, or what went wrong before the backend had the file. */
export type AttachmentFailure =
  /** Over the type's cap (`max_bytes`), refused before any upload. */
  | { kind: "too_large"; maxBytes: number }
  /** Not a type this deployment reads (`GET /v1/capabilities/attachments`). */
  | { kind: "not_accepted" }
  /** Nothing in it: the backend takes only files with bytes. */
  | { kind: "empty" }
  /** It could not be read to hash it: moved or deleted after it was chosen. */
  | { kind: "unreadable" }
  /** The page reloaded while it was on its way: its bytes are gone from this tab. */
  | { kind: "interrupted" }
  /** The storage refused or never took the bytes. */
  | { kind: "upload_failed" }
  /** The device could not reach the backend. */
  | { kind: "connection" }
  /** The backend refused to open it, with its own words where it sent them (`window_exhausted`). */
  | { kind: "refused"; message: string | null; reference: string | null };

export function failureWords(failure: AttachmentFailure, intl: IntlShape): string {
  switch (failure.kind) {
    case "too_large":
      return intl.formatMessage(
        { id: "attachment.error.tooLarge" },
        { size: formatFileSize(failure.maxBytes, intl) },
      );
    case "not_accepted":
      return intl.formatMessage({ id: "attachment.error.notAccepted" });
    case "empty":
      return intl.formatMessage({ id: "attachment.error.empty" });
    case "unreadable":
      return intl.formatMessage({ id: "attachment.error.cannotOpen" });
    case "interrupted":
      return intl.formatMessage({ id: "attachment.error.reloaded" });
    case "upload_failed":
      return intl.formatMessage({ id: "attachment.error.notReceived" });
    case "connection":
      return intl.formatMessage({ id: "attachment.error.connection" });
    case "refused":
      return failure.message ?? intl.formatMessage({ id: "attachment.error.generic" });
    default: {
      const unhandled: never = failure;
      return unhandled;
    }
  }
}
