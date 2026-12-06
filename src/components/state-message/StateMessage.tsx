import type { ReactNode } from "react";
import { ReferenceId } from "../reference-id";
import "./state-message.css";

/**
 * - `empty`: nothing is here yet; may carry an illustration (17-illustration.md §1).
 * - `unavailable`: what was asked for cannot be shown (it does not exist, or is no longer shared).
 * - `failure`: loading it failed; announced at once, with a way to try again and the reference.
 */
export type StateMessageTone = "empty" | "unavailable" | "failure";

export interface StateMessageProps {
  tone: StateMessageTone;
  /** What the student sees, as a heading: "This conversation isn't available". */
  title: string;
  /** Why, and what they can do, in the caller's words (backend copy where it exists). */
  description?: ReactNode;
  /** For `empty` only: a decorative illustration (`StartConversationIllustration`). */
  illustration?: ReactNode;
  /** The one control that moves the student on ("New chat", "Try again"). */
  action?: ReactNode;
  /** For `failure`: the failing response's `X-Correlation-ID`, copyable, in a secondary position (D9). */
  reference?: string | null | undefined;
  /** The heading's level in the page's outline. Default 2. */
  headingLevel?: 1 | 2 | 3 | undefined;
  className?: string | undefined;
}

/**
 * A view with nothing to show, stated in place where its content would be (components/StateMessage.md):
 * a heading, a sentence, one action, and for a failure its reference. An empty view may carry an
 * illustration; an unavailable or failed one never does, since an error is text with a next step
 * (17-illustration.md §1). Silent: what led here already sounded.
 */
export function StateMessage({
  tone,
  title,
  description,
  illustration,
  action,
  reference,
  headingLevel = 2,
  className,
}: StateMessageProps) {
  const Heading = `h${headingLevel}` as const;
  return (
    <div
      className={["eulen-state-message", className].filter(Boolean).join(" ")}
      data-tone={tone}
      // A failure is announced at once; an empty or unavailable view is simply the page's content.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role={tone === "failure" ? "alert" : undefined}
    >
      {tone === "empty" && illustration ? (
        <div className="eulen-state-message-illustration">{illustration}</div>
      ) : null}
      <Heading className="eulen-state-message-title" dir="auto">
        {title}
      </Heading>
      {description ? (
        <div className="eulen-state-message-description" dir="auto">
          {description}
        </div>
      ) : null}
      {action ? <div className="eulen-state-message-action">{action}</div> : null}
      {tone === "failure" && reference ? (
        <div className="eulen-state-message-reference">
          <ReferenceId id={reference} />
        </div>
      ) : null}
    </div>
  );
}
