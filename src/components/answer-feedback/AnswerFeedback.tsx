import { ThumbsDown, ThumbsUp } from "lucide-react";
import { type MouseEvent, useEffect, useId, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { cue, soundInput } from "../../lib/sound/sound";
import { Button, IconButton } from "../button";
import { Chip, ChipGroup } from "../chip";
import { Textarea } from "../textarea";
import { Tooltip } from "../tooltip";
import "./answer-feedback.css";

/** Helpful or not: what a student says about one answer (eulen-backend `AnswerFeedback.rating`). */
export type FeedbackRating = "helpful" | "not_helpful";

/** The student's own feedback on one answer, as the backend holds it. */
export interface FeedbackValue {
  rating: FeedbackRating;
  /** The reasons chosen, by the backend's identifiers: only with `not_helpful`. */
  reasons: readonly string[];
  note: string | null;
}

/** A reason the student can give for an unhelpful answer: the backend's identifier and its words. */
export interface FeedbackReason {
  id: string;
  label: string;
}

/** The most a note may hold: the backend refuses more. */
export const FEEDBACK_NOTE_MAX = 1000;

export interface AnswerFeedbackProps {
  /** The reader's own feedback on this answer, or null for none. */
  value: FeedbackValue | null;
  /**
   * Rates the answer, or takes the rating back (`null`). The screen saves it and shows the new value at
   * once; when saving fails it puts the old one back and says so.
   */
  onRate: (rating: FeedbackRating | null) => void;
  /**
   * Sends what went wrong with an unhelpful answer. The form waits while the promise runs, closes when
   * it resolves, and stays open with what was written when it rejects, so the screen can say why.
   */
  onDetails: (details: { reasons: string[]; note: string | null }) => Promise<unknown>;
  /** The reasons offered for an unhelpful answer, in their order. */
  reasons: readonly FeedbackReason[];
}

/** The words the student wrote, trimmed; an empty note is no note. */
function noteOf(text: string): string | null {
  const trimmed = text.trim();
  return trimmed === "" ? null : trimmed;
}

function sameReasons(a: readonly string[], b: readonly string[]) {
  return a.length === b.length && a.every((reason) => b.includes(reason));
}

/**
 * Whether an answer helped (docs/design/components/AnswerFeedback.md, 20-chat.md §18): Helpful and
 * Not helpful, two toggles among the answer's actions. Pressing one rates the answer at once; pressing
 * it again takes the rating back. Not helpful also opens a short form under the actions: what went
 * wrong (reasons to choose, any number) and a note, both optional, with who reads them said plainly.
 *
 * It renders its toggles and its form as two siblings, so it can sit in a row of actions and the form
 * still takes the row's whole width below them (answer-feedback.css).
 */
export function AnswerFeedback({ value, onRate, onDetails, reasons }: AnswerFeedbackProps) {
  const intl = useIntl();
  const reduced = useReducedMotion();
  const formId = useId();
  const titleId = useId();
  const [opened, setOpen] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  /** Said once through the polite output when the rating or the form changes. */
  const [said, setSaid] = useState<string | null>(null);
  const notHelpfulButton = useRef<HTMLButtonElement>(null);
  const firstReason = useRef<HTMLDivElement>(null);
  const focusReason = useRef(false);

  const rating = value?.rating ?? null;
  // Rated otherwise elsewhere (another tab, a save that failed): the form goes with the rating, and
  // does not come back by itself if the rating returns.
  const [ratingSeen, setRatingSeen] = useState(rating);
  if (ratingSeen !== rating) {
    setRatingSeen(rating);
    if (rating !== "not_helpful") setOpen(false);
  }
  const open = opened && rating === "not_helpful";
  const wasOpen = useRef(false);

  // The form opened from the Not helpful press: focus goes to its first reason, where the student
  // continues, once it is on the page.
  useEffect(() => {
    if (!open || !focusReason.current) return;
    focusReason.current = false;
    firstReason.current?.querySelector<HTMLElement>("button")?.focus();
  }, [open]);

  // The form went while focus was in it (a save that failed took the rating back): focus returns to
  // Not helpful rather than to the page.
  useEffect(() => {
    const closed = wasOpen.current && !open;
    wasOpen.current = open;
    if (closed && (document.activeElement === null || document.activeElement === document.body)) {
      notHelpfulButton.current?.focus();
    }
  }, [open]);

  const helpfulLabel = intl.formatMessage({ id: "answerFeedback.helpful" });
  const notHelpfulLabel = intl.formatMessage({ id: "answerFeedback.notHelpful" });

  const close = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) requestAnimationFrame(() => notHelpfulButton.current?.focus());
  };

  const rate = (next: FeedbackRating, event: MouseEvent<HTMLButtonElement>) => {
    // The toggle's own sound stands for the press (15-sound.md §4: an item that holds a choice).
    event.preventDefault();
    const input = soundInput(event);
    if (rating === next) {
      cue("toggle", { input, emphasis: "subtle", direction: "back" });
      onRate(null);
      setOpen(false);
      setSaid(intl.formatMessage({ id: "answerFeedback.removed" }));
      return;
    }
    cue("toggle", { input, emphasis: "subtle", direction: "forward" });
    onRate(next);
    if (next === "helpful") {
      setOpen(false);
      setSaid(intl.formatMessage({ id: "answerFeedback.savedHelpful" }));
      return;
    }
    setChosen([...(value?.reasons ?? [])]);
    setNote(value?.note ?? "");
    focusReason.current = true;
    setOpen(true);
    setSaid(intl.formatMessage({ id: "answerFeedback.savedNotHelpful" }));
  };

  const details = { reasons: chosen, note: noteOf(note) };
  const changed =
    !sameReasons(details.reasons, value?.reasons ?? []) || details.note !== (value?.note ?? null);
  const canSend = (details.reasons.length > 0 || details.note !== null) && changed;

  const send = () => {
    if (!canSend || sending) return;
    setSending(true);
    onDetails(details).then(
      () => {
        setSending(false);
        cue("success", { emphasis: "subtle" });
        setSaid(intl.formatMessage({ id: "answerFeedback.sent" }));
        close(true);
      },
      () => setSending(false),
    );
  };

  return (
    <div className="eulen-answer-feedback" data-reduced-motion={reduced ? "" : undefined}>
      <div
        className="eulen-answer-feedback-toggles"
        // Two toggles with one name, not a form's fieldset: the WAI-ARIA group role.
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="group"
        aria-label={intl.formatMessage({ id: "answerFeedback.label" })}
      >
        <Tooltip label={helpfulLabel}>
          <IconButton
            variant="ghost"
            size="xs"
            label={helpfulLabel}
            aria-pressed={rating === "helpful"}
            className="eulen-answer-feedback-toggle"
            onClick={(event) => rate("helpful", event)}
          >
            <ThumbsUp strokeWidth={2} />
          </IconButton>
        </Tooltip>
        <Tooltip label={notHelpfulLabel}>
          <IconButton
            ref={notHelpfulButton}
            variant="ghost"
            size="xs"
            label={notHelpfulLabel}
            aria-pressed={rating === "not_helpful"}
            // Only while the form shows: closed, pressing it takes the rating back, never expands.
            aria-expanded={open ? true : undefined}
            aria-controls={open ? formId : undefined}
            className="eulen-answer-feedback-toggle"
            onClick={(event) => rate("not_helpful", event)}
          >
            <ThumbsDown strokeWidth={2} />
          </IconButton>
        </Tooltip>
      </div>
      <output className="eulen-visually-hidden">{said}</output>
      {open ? (
        <form
          id={formId}
          className="eulen-answer-feedback-form"
          onSubmit={(event) => {
            event.preventDefault();
            send();
          }}
        >
          <div className="eulen-answer-feedback-panel">
            <p className="eulen-answer-feedback-title" id={titleId}>
              {intl.formatMessage({ id: "answerFeedback.title" })}
            </p>
            <ChipGroup
              ref={firstReason}
              className="eulen-answer-feedback-reasons"
              aria-labelledby={titleId}
            >
              {reasons.map((reason) => {
                const on = chosen.includes(reason.id);
                return (
                  <Chip
                    key={reason.id}
                    variant="outline"
                    selected={on}
                    disabled={sending}
                    onClick={() =>
                      setChosen((all) =>
                        on ? all.filter((id) => id !== reason.id) : [...all, reason.id],
                      )
                    }
                  >
                    {reason.label}
                  </Chip>
                );
              })}
            </ChipGroup>
            <Textarea
              label={intl.formatMessage({ id: "answerFeedback.note" })}
              value={note}
              onValueChange={setNote}
              rows={2}
              autoResize
              maxRows={6}
              maxLength={FEEDBACK_NOTE_MAX}
              disabled={sending}
              onKeyDown={(event) => {
                // Escape is Not now, as in the message editor; the note stays for another try.
                if (event.key !== "Escape" || sending) return;
                event.preventDefault();
                event.stopPropagation();
                cue("close", { emphasis: "subtle" });
                close(true);
              }}
            />
            <p className="eulen-answer-feedback-privacy">
              {intl.formatMessage({ id: "answerFeedback.privacy" })}
            </p>
            <div className="eulen-answer-feedback-actions">
              <Button
                type="submit"
                variant="outline"
                size="sm"
                disabled={!canSend}
                loading={sending}
                loadingLabel={intl.formatMessage({ id: "answerFeedback.sending" })}
                onClick={(event) => {
                  // Its outcome sounds (`success`), not the press.
                  event.preventDefault();
                  send();
                }}
              >
                {intl.formatMessage({ id: "answerFeedback.send" })}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={sending}
                onClick={(event) => {
                  event.preventDefault();
                  cue("close", { input: soundInput(event), emphasis: "subtle" });
                  close(true);
                }}
              >
                {intl.formatMessage({ id: "answerFeedback.skip" })}
              </Button>
            </div>
          </div>
        </form>
      ) : null}
    </div>
  );
}
