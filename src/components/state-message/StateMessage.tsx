import { type ReactNode, useRef } from "react";
import { type CharacterState, EulenCharacter } from "../eulen-character";
import { ReferenceId } from "../reference-id";
// The brand face, for the line Eulen says under the character.
import "../brand/brand.css";
import { useOneLine } from "./fit";
import "./state-message.css";

/**
 * - `empty`: nothing is here yet.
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
  /**
   * Eulen's character above the heading, in the state the view's data says (17-character.md §9): a
   * page's own empty, unavailable or failed view, never a small one inside a panel. Decorative: the
   * heading says the same thing in words.
   */
  character?: CharacterState | undefined;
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
 * Eulen's character above it where the page asks for it (an empty view large, a problem smaller and
 * quieter), a heading, a sentence, one action, and for a failure its reference. Silent: what led here
 * already sounded.
 */
export function StateMessage({
  tone,
  title,
  description,
  character,
  action,
  reference,
  headingLevel = 2,
  className,
}: StateMessageProps) {
  const Heading = `h${headingLevel}` as const;
  const heading = useRef<HTMLHeadingElement>(null);
  // Eulen's line under the large character holds one line at every width (StateMessage.md).
  useOneLine(heading, tone === "empty" && character !== undefined, title);
  return (
    <div
      className={["eulen-state-message", className].filter(Boolean).join(" ")}
      data-tone={tone}
      data-character={character === undefined ? undefined : ""}
      // A failure is announced at once; an empty or unavailable view is simply the page's content.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role={tone === "failure" ? "alert" : undefined}
    >
      {character === undefined ? null : (
        <EulenCharacter
          className="eulen-state-message-character"
          state={character}
          size={tone === "empty" ? "large" : "medium"}
        />
      )}
      <Heading ref={heading} className="eulen-state-message-title" dir="auto">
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
