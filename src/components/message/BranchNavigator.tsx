import { ChevronLeft, ChevronRight } from "lucide-react";
import { useIntl } from "react-intl";
import { cue } from "../../lib/sound/sound";
import { IconButton } from "../button";

export interface BranchNavigatorProps {
  /** Which version is shown, from 1 (`MessageResponse.branch_position`). */
  position: number;
  /** How many versions there are (`branch_total`). */
  total: number;
  /** Shows the version before. Without it (or at the first), the button is off. */
  onPrevious?: (() => void) | undefined;
  /** Shows the version after. Without it (or at the last), the button is off. */
  onNext?: (() => void) | undefined;
}

/**
 * "2 / 3", between previous and next, for a message that has other versions (an edit, an answer
 * given again). Numbers are in the interface's digits. Nothing is drawn when there is one version.
 */
export function BranchNavigator({ position, total, onPrevious, onNext }: BranchNavigatorProps) {
  const intl = useIntl();
  if (total <= 1) return null;
  const values = { position, total };
  const canGoBack = onPrevious !== undefined && position > 1;
  const canGoOn = onNext !== undefined && position < total;

  return (
    <div
      className="eulen-branch"
      // A named set of two buttons and the place between them: the WAI-ARIA group role.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="group"
      aria-label={intl.formatMessage({ id: "message.branch" }, values)}
    >
      <IconButton
        variant="ghost"
        size="xs"
        className="eulen-branch-step"
        label={intl.formatMessage({ id: "message.branch.previous" })}
        disabled={!canGoBack}
        onClick={(event) => {
          // Moving between versions is paging: `navigate`, with its direction (15-sound.md §4).
          event.preventDefault();
          cue("navigate", { emphasis: "subtle", direction: "back" });
          onPrevious?.();
        }}
      >
        <ChevronLeft strokeWidth={2} />
      </IconButton>
      <span className="eulen-branch-place" aria-hidden="true">
        {intl.formatMessage({ id: "message.branch.short" }, values)}
      </span>
      <IconButton
        variant="ghost"
        size="xs"
        className="eulen-branch-step"
        label={intl.formatMessage({ id: "message.branch.next" })}
        disabled={!canGoOn}
        onClick={(event) => {
          event.preventDefault();
          cue("navigate", { emphasis: "subtle", direction: "forward" });
          onNext?.();
        }}
      >
        <ChevronRight strokeWidth={2} />
      </IconButton>
    </div>
  );
}
