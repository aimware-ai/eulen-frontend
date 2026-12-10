import { useRender } from "@base-ui/react/use-render";
import { CircleAlert, RotateCcw, X } from "lucide-react";
import { type ReactNode, type Ref, useEffect, useRef } from "react";
import { useIntl } from "react-intl";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { cue } from "../../lib/sound/sound";
import { IconButton } from "../button";
import { MorphText } from "../morph-text";
import { Spinner } from "../spinner/Spinner";
import { fileKind, formatFileSize, splitName } from "./file";
import { FileTypeIcon } from "./FileTypeIcon";
import "./attachment.css";

/**
 * Where an attachment is, from the student's choice to a file Eulen can read (eulen-backend
 * `IngestStatus`, with the upload in between, which is the client's own):
 * - `pending`: chosen, not yet sending (the backend row exists, or is being asked for);
 * - `uploading`: the bytes are on their way; `progress` says how far when the browser knows;
 * - `processing`: arrived, and being read (`ingest_status: processing`);
 * - `ready`: readable (`ready`);
 * - `failed`: will not be read; `error` says why, in the caller's words.
 */
export type AttachmentStatus = "pending" | "uploading" | "processing" | "ready" | "failed";

export interface AttachmentItem {
  /** Stable across the attachment's life (the client's own key before the backend's id exists). */
  id: string;
  /** The file's name as the student chose it. */
  name: string;
  /** In bytes. */
  size: number;
  /** The declared type (`File.type`, or `AttachmentResponse.mime`). */
  mime: string;
  status: AttachmentStatus;
  /** How much has been sent, from 0 to 1, while `uploading`; absent or `null` when unknown. */
  progress?: number | null | undefined;
  /** Why it failed, in words for the student (from `error_reason`, written by the caller). */
  error?: string | undefined;
  /**
   * Whether trying it again can help, once it has failed. Default true; false for a file refused for
   * what it is (too large, a type not read) or whose bytes are gone (the page reloaded): it can only
   * be removed.
   */
  retryable?: boolean | undefined;
  /**
   * Where the file opens, once it is ready and the student may read it (the reader, 35-reader.md §4.3):
   * the name and details become one link. Absent, the chip only says what the file is.
   */
  href?: string | undefined;
}

export interface AttachmentChipProps {
  attachment: AttachmentItem;
  /** Removes it from the message. Without it the chip has no remove button. */
  onRemove?: (() => void) | undefined;
  /** Tries a failed attachment again. Shown only when failed. */
  onRetry?: (() => void) | undefined;
  /** How an `href` is rendered: the app's router anchor, so it opens in place. Default a plain `a`. */
  renderLink?: useRender.RenderProp | undefined;
  ref?: Ref<HTMLLIElement>;
}

/** The design system's state for each step (12-design-system.md §2). */
const DESIGN_STATUS = {
  pending: "pending",
  uploading: "working",
  processing: "working",
  ready: "success",
  failed: "failure",
} as const satisfies Record<AttachmentStatus, string>;

const WORKING: ReadonlySet<AttachmentStatus> = new Set(["uploading", "processing"]);

/** A progress fraction held to 0–1, or `null` when there is none to show. */
function knownProgress(attachment: AttachmentItem): number | null {
  const { status, progress } = attachment;
  if (status !== "uploading" || progress === undefined || progress === null) return null;
  if (!Number.isFinite(progress)) return null;
  return Math.min(1, Math.max(0, progress));
}

/**
 * The sounds of an attachment's work (12-design-system.md §8, "Attachment chip"): `loading` when the
 * work starts, `success` or `error` when it ends. Only changes are heard: a chip that appears already
 * working, ready or failed (a message read again, a page opened) is silent, and the sound module keeps several files that
 * settle together to one sound (15-sound.md §5).
 */
function useAttachmentSounds(status: AttachmentStatus) {
  const previous = useRef<AttachmentStatus | null>(null);
  useEffect(() => {
    const before = previous.current;
    previous.current = status;
    if (before === status) return;
    if (WORKING.has(status) && before !== null && !WORKING.has(before)) {
      cue("loading", { emphasis: "subtle" });
    } else if (before !== null && status === "ready") {
      cue("success", { emphasis: "subtle" });
    } else if (before !== null && status === "failed") {
      cue("error");
    }
  }, [status]);
}

/** The chip's name and details: a link to the file when it opens somewhere, text otherwise. */
function ChipText({
  href,
  render,
  children,
}: {
  href: string | undefined;
  render: useRender.RenderProp | undefined;
  children: ReactNode;
}) {
  const link = useRender({
    defaultTagName: "a",
    ...(render === undefined ? {} : { render }),
    props: { className: "eulen-attachment-text eulen-attachment-link", href, children },
    enabled: href !== undefined,
  });
  if (href === undefined) return <span className="eulen-attachment-text">{children}</span>;
  return link;
}

/** A determinate ring for an upload whose progress is known. Decorative: the progress bar names it. */
function ProgressRing({ value }: { value: number }) {
  return (
    <svg className="eulen-attachment-ring" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle className="eulen-attachment-ring-track" cx="12" cy="12" r="9.5" />
      <circle
        className="eulen-attachment-ring-value"
        cx="12"
        cy="12"
        r="9.5"
        pathLength={100}
        strokeDasharray={`${value * 100} 100`}
      />
    </svg>
  );
}

/**
 * One file attached to a message: its kind, its name cut short in the middle with the extension kept,
 * and a second line that changes in place with where it is (waiting, uploading with its share,
 * reading, its size once ready, or why it failed). It can be removed, and tried again when it failed.
 */
export function AttachmentChip({
  attachment,
  onRemove,
  onRetry,
  renderLink,
  ref,
}: AttachmentChipProps) {
  const intl = useIntl();
  const reduced = useReducedMotion();
  const { name, size, mime, status, error } = attachment;
  const progress = knownProgress(attachment);
  const { stem, extension } = splitName(name);
  const kind = fileKind(mime, name);
  useAttachmentSounds(status);

  let meta: string;
  switch (status) {
    case "pending":
      meta = intl.formatMessage({ id: "attachment.status.pending" });
      break;
    case "uploading":
      meta =
        progress === null
          ? intl.formatMessage({ id: "attachment.status.uploading" })
          : intl.formatMessage({ id: "attachment.status.uploadingProgress" }, { progress });
      break;
    case "processing":
      meta = intl.formatMessage({ id: "attachment.status.processing" });
      break;
    case "ready":
      meta = formatFileSize(size, intl);
      break;
    case "failed":
      meta =
        error !== undefined && error !== ""
          ? error
          : intl.formatMessage({ id: "attachment.status.failed" });
      break;
    default: {
      const unreachable: never = status;
      throw new Error(`Unknown attachment status: ${String(unreachable)}`);
    }
  }

  let badge;
  if (status === "failed") badge = <CircleAlert strokeWidth={2} />;
  else if (progress !== null) badge = <ProgressRing value={progress} />;
  else if (WORKING.has(status)) badge = <Spinner />;
  else badge = <FileTypeIcon kind={kind} strokeWidth={1.75} />;

  return (
    <li
      ref={ref}
      className="eulen-attachment"
      data-status={DESIGN_STATUS[status]}
      data-step={status}
      data-reduced-motion={reduced ? "" : undefined}
    >
      <span className="eulen-attachment-badge" aria-hidden="true">
        {/* The key replays the glyph's entrance when what it shows changes (change in place). */}
        <span
          className="eulen-attachment-glyph"
          key={status === "uploading" && progress !== null ? "ring" : status}
        >
          {badge}
        </span>
      </span>
      <ChipText href={status === "ready" ? attachment.href : undefined} render={renderLink}>
        <span className="eulen-attachment-name" dir="auto">
          <bdi className="eulen-attachment-stem">{stem}</bdi>
          {extension === "" ? null : <bdi className="eulen-attachment-extension">{extension}</bdi>}
        </span>
        <span className="eulen-attachment-meta" dir="auto">
          <MorphText text={meta} shimmer={status === "processing"} />
        </span>
      </ChipText>
      {progress === null ? null : (
        <progress
          className="eulen-visually-hidden"
          aria-label={intl.formatMessage({ id: "attachment.progress" }, { name })}
          max={100}
          value={Math.round(progress * 100)}
        />
      )}
      {status === "failed" && onRetry && attachment.retryable !== false ? (
        <IconButton
          variant="ghost"
          size="xs"
          className="eulen-attachment-retry"
          label={intl.formatMessage({ id: "attachment.retry" }, { name })}
          onClick={onRetry}
        >
          <RotateCcw strokeWidth={2} />
        </IconButton>
      ) : null}
      {onRemove ? (
        <IconButton
          variant="ghost"
          size="xs"
          className="eulen-attachment-remove"
          label={intl.formatMessage({ id: "chip.remove" }, { label: name })}
          onClick={(event) => {
            // Removing is `close`, as a removable tag's is (15-sound.md §4), not the press's `tap`.
            event.preventDefault();
            cue("close", { emphasis: "subtle" });
            onRemove();
          }}
        >
          <X strokeWidth={2} />
        </IconButton>
      ) : null}
    </li>
  );
}
