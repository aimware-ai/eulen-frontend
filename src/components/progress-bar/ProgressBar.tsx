import { Check, X } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { cssVariables } from "../../lib/layout/css-variables";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { cue } from "../../lib/sound/sound";
import { MorphText } from "../morph-text";
import { Spinner } from "../spinner/Spinner";
import "../../styles/visually-hidden.css";
import "./progress-bar.css";

/**
 * Where the work stands, in the design system's words (12-design-system.md §2). `working` is drawn as
 * `pending` while how much is done is not known.
 */
export type ProgressBarStatus = "working" | "success" | "failure";

export interface ProgressBarProps {
  /**
   * What is happening, in the student's terms ("Uploading notes.pdf"), and then how it ended
   * ("Uploaded notes.pdf"). It names the bar, and changes in place.
   */
  label: string;
  /**
   * How much is done, from 0 to `max`, exactly as the work reports it; `null` or absent while that is
   * not known. Never estimated: without a value the bar draws nothing it does not know.
   */
  value?: number | null | undefined;
  /** What `value` counts up to. Default 1. */
  max?: number | undefined;
  /** Default `working`. `success` fills the bar; `failure` holds it where the work stopped. */
  status?: ProgressBarStatus | undefined;
  /**
   * How much is done in words, where a share is not the clearest ("3.1 of 7.4 MB"), in the interface's
   * digits. Shown in place of the share and spoken as the bar's value. Never round the done figure up:
   * 7.37 of 7.4 MB is "7.3 of 7.4 MB", not "7.4 of 7.4 MB".
   */
  valueText?: string | undefined;
  /** One line under the bar: why it stopped and what to do next, or a fact about the work. */
  detail?: string | undefined;
  /** One control at the end of the label's line: Cancel while it works, Try again once it failed. */
  action?: ReactNode;
  /** Plays nothing: for work whose start and end the control that began it already sounds. */
  silent?: boolean | undefined;
  className?: string | undefined;
}

/** The drawn state: the design system's four (12-design-system.md §2). */
type DrawnStatus = "pending" | "working" | "success" | "failure";

/** The value done, held to 0–`max`, or `null` when there is none to show. */
function heldValue(value: number | null | undefined, max: number): number | null {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  if (!Number.isFinite(max) || max <= 0) return null;
  return Math.min(max, Math.max(0, value));
}

/**
 * The whole percent done, floored, so 99.6% reads 99 and only all of it reads 100. The share is first
 * settled to a millionth: binary fractions put 0.58 × 100 at 57.99999999999999, which a bare floor
 * would read as 57.
 */
function flooredPercent(share: number): number {
  return Math.floor(Math.round(share * 1e6) / 1e4);
}

/**
 * The sounds of the work the bar shows (15-sound.md §4): `loading`, subtle, when it starts again after
 * it had ended; `success`, subtle, or `error` when it ends. Only changes are heard: a bar that appears
 * already working, finished or failed is silent, as an attachment chip is.
 */
function useProgressSounds(status: ProgressBarStatus, silent: boolean) {
  const previous = useRef<ProgressBarStatus | null>(null);
  useEffect(() => {
    const before = previous.current;
    previous.current = status;
    if (silent || before === null || before === status) return;
    if (status === "working") cue("loading", { emphasis: "subtle" });
    else if (status === "success") cue("success", { emphasis: "subtle" });
    else cue("error");
  }, [status, silent]);
}

/**
 * What changed that is worth saying (12-design-system.md §2, §5), on the same changes the sounds mark:
 * work starting again after it had ended (Try again) and how it ended, politely, and a failure at once.
 * A bar that appears is not announced: it stands where the control the student pressed was, and a live
 * region filled as it mounts is not reliably heard; the caller's control is the acknowledgement.
 */
function useOutcomeAnnouncement(
  status: ProgressBarStatus,
  words: string,
): { polite: string; urgent: string } {
  const [said, setSaid] = useState({ status, polite: "", urgent: "" });
  // Kept from the render in which the status changed, so the words are those of that moment.
  if (said.status !== status) {
    setSaid({
      status,
      polite: status === "failure" ? "" : words,
      urgent: status === "failure" ? words : "",
    });
  }
  return said;
}

/**
 * A determinate line of progress for one piece of work the student is waiting on: a file arriving or
 * leaving, an export being made (components/ProgressBar.md). The ink fills a pale track by exactly
 * what the work reports; while that is not known the track stays still, the label shimmers and the
 * ring turns where the share will be. The share is never rounded up, so it says 100% only when all
 * of it is done. It ends in place: filled with a drawn check, or held where it stopped with a drawn
 * cross and the reason beneath.
 */
export function ProgressBar({
  label,
  value,
  max = 1,
  status = "working",
  valueText,
  detail,
  action,
  silent = false,
  className,
}: ProgressBarProps) {
  const intl = useIntl();
  const reduced = useReducedMotion();
  const labelId = useId();
  const detailId = useId();
  useProgressSounds(status, silent);

  // Done is all of it; otherwise only what was reported. A failure before any report claims no share.
  const reported = heldValue(value, max);
  const done = status === "success" ? max : reported;
  const share = done === null ? null : done / max;
  const drawn: DrawnStatus = status === "working" && reported === null ? "pending" : status;
  const percent =
    share === null
      ? undefined
      : intl.formatNumber(flooredPercent(share) / 100, {
          style: "percent",
          maximumFractionDigits: 0,
        });
  const spoken = share === null ? undefined : (valueText ?? percent);

  const announced = useOutcomeAnnouncement(
    status,
    status === "failure" && detail !== undefined && detail !== ""
      ? intl.formatMessage({ id: "progressBar.announce.failed" }, { label, detail })
      : label,
  );

  let reading: ReactNode;
  if (drawn === "pending") reading = <Spinner />;
  else if (drawn === "success") reading = <Check strokeWidth={2.5} />;
  else if (drawn === "failure") reading = <X strokeWidth={2.5} />;
  else reading = <span dir="auto">{valueText ?? percent}</span>;

  return (
    <div
      className={["eulen-progress", className].filter(Boolean).join(" ")}
      data-status={drawn}
      data-reduced-motion={reduced ? "" : undefined}
    >
      <div className="eulen-progress-head">
        <span className="eulen-progress-label" id={labelId} dir="auto">
          <MorphText text={label} shimmer={drawn === "pending"} />
        </span>
        <span className="eulen-progress-reading" aria-hidden="true">
          {/* The key replays the glyph's entrance when what it shows changes (change in place). */}
          <span className="eulen-progress-glyph" key={drawn}>
            {reading}
          </span>
        </span>
        {action === undefined || action === null ? null : (
          <span className="eulen-progress-action">{action}</span>
        )}
      </div>
      {/* A native <progress> cannot hold the ink drawn inside it, nor slide it in place (its content is a
          fallback, never rendered), so the track carries the progressbar role. */}
      <div
        className="eulen-progress-track"
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="progressbar"
        aria-labelledby={labelId}
        aria-describedby={detail ? detailId : undefined}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={done ?? undefined}
        aria-valuetext={spoken}
      >
        <span className="eulen-progress-fill" style={cssVariables({ "--progress": share ?? 0 })} />
      </div>
      {detail ? (
        <p className="eulen-progress-detail" id={detailId} dir="auto">
          {detail}
        </p>
      ) : null}
      <output className="eulen-visually-hidden">{announced.polite}</output>
      <span className="eulen-visually-hidden" role="alert">
        {announced.urgent}
      </span>
    </div>
  );
}
