import { ArrowUp } from "lucide-react";
import { useId } from "react";
import { useIntl } from "react-intl";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { cue, soundInput } from "../../lib/sound/sound";
import "./follow-ups.css";

export interface FollowUpsProps {
  /**
   * The next questions the backend wrote for this answer (`MessageResponse.follow_ups`, the thread's
   * `follow_ups` event), in its order. Nothing is drawn for none.
   */
  questions: readonly string[];
  /** Sends the question as the student's next message, as if they had typed it. */
  onAsk: (question: string) => void;
  /** Nothing can be sent now (offline): the questions stay readable, not pressable. */
  disabled?: boolean | undefined;
}

/**
 * Follow-up questions under the latest answer (docs/design/components/FollowUps.md, 20-chat.md §18): up
 * to three questions the student might ask next, each one press from being sent. They are the student's
 * own words to send, so each row reads as a question and ends in the composer's send arrow. They arrive
 * after the answer has finished and make no sound then: the answer's own `ready` was the moment's cue.
 */
export function FollowUps({ questions, onAsk, disabled = false }: FollowUpsProps) {
  const intl = useIntl();
  const reduced = useReducedMotion();
  const labelId = useId();
  if (questions.length === 0) return null;
  return (
    <div
      className="eulen-follow-ups"
      // A labeled set of actions, not a form's fieldset: the WAI-ARIA group role.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="group"
      aria-labelledby={labelId}
      data-reduced-motion={reduced ? "" : undefined}
    >
      <p className="eulen-follow-ups-label" id={labelId}>
        {intl.formatMessage({ id: "followUps.label" })}
      </p>
      <ul className="eulen-follow-ups-list">
        {questions.map((question) => (
          <li key={question}>
            <button
              type="button"
              className="eulen-follow-up"
              disabled={disabled}
              onClick={(event) => {
                // Sending a message is `tap` (15-sound.md §4: "Message sent"), as the composer's Send.
                cue("tap", { input: soundInput(event), emphasis: "subtle" });
                onAsk(question);
              }}
            >
              <span className="eulen-follow-up-text" dir="auto">
                {question}
              </span>
              <ArrowUp className="eulen-follow-up-icon" strokeWidth={2} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
