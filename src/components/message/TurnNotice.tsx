import { CircleAlert, Info, Square } from "lucide-react";
import { useIntl } from "react-intl";
import { cue } from "../../lib/sound/sound";
import { Button } from "../button";
import { ReferenceId } from "../reference-id";

/**
 * How a turn ended, when there is something to say:
 * - `failure`: it did not finish (`turnNotice` for a failed turn), with a way to try again;
 * - `stopped`: someone stopped it; what it wrote so far stays above;
 * - `info`: it finished with something to know (an answer cut at its length limit, a message withdrawn).
 */
export type TurnNoticeTone = "failure" | "stopped" | "info";

export interface TurnNoticeProps {
  tone: TurnNoticeTone;
  /** The words, from the caller: the conversation engine's `turnNotice` or the backend's own. */
  message: string;
  /** The failing response's `X-Correlation-ID`, shown small and copyable (D9). */
  reference?: string | null | undefined;
  /** "Try again". */
  onRetry?: (() => void) | undefined;
  /** "Dismiss": the notice goes; the turn's record does not change. */
  onDismiss?: (() => void) | undefined;
}

/**
 * A short notice under an answer that did not end as asked: what happened in plain words, a next step,
 * and the reference in a secondary position (12-design-system.md §2, `failure`). It is drawn in place,
 * where the answer is, never as a toast. A failure is announced at once; the others politely.
 */
export function TurnNotice({ tone, message, reference, onRetry, onDismiss }: TurnNoticeProps) {
  const intl = useIntl();
  return (
    <div
      className="eulen-turn-notice"
      data-tone={tone}
      // A failure is urgent; the others are polite. One element carries either role.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role={tone === "failure" ? "alert" : "status"}
    >
      <span className="eulen-turn-notice-icon" aria-hidden="true">
        {tone === "failure" ? <CircleAlert strokeWidth={2} /> : null}
        {tone === "stopped" ? <Square strokeWidth={2.5} fill="currentColor" /> : null}
        {tone === "info" ? <Info strokeWidth={2} /> : null}
      </span>
      <div className="eulen-turn-notice-body">
        <p className="eulen-turn-notice-message" dir="auto">
          {message}
        </p>
        {reference ? <ReferenceId id={reference} /> : null}
      </div>
      {onRetry || onDismiss ? (
        <div className="eulen-turn-notice-actions">
          {onRetry ? (
            <Button variant="outline" size="sm" onClick={onRetry}>
              {intl.formatMessage({ id: "message.notice.retry" })}
            </Button>
          ) : null}
          {onDismiss ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={(event) => {
                // Dismissing is `close`, as closing a notice is (15-sound.md §4).
                event.preventDefault();
                cue("close", { emphasis: "subtle" });
                onDismiss();
              }}
            >
              {intl.formatMessage({ id: "message.notice.dismiss" })}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
