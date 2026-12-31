import { useDirection } from "@base-ui/react/direction-provider";
import { TriangleAlert } from "lucide-react";
import { useIntl } from "react-intl";
import { Badge } from "../badge";
import "./source.css";

/**
 * Says that a source is a paper known to have been retracted (founders, 2026-12-31: a saved paper stays
 * in use, and says so). Only what the backend reports is said: nothing is drawn for any other source,
 * and never that one was checked, because `false` there says nothing about it.
 */

/** Beside a source's title. `id` lets the control that opens the source be described by it. */
export function RetractedBadge({ id }: { id?: string | undefined }) {
  const intl = useIntl();
  const direction = useDirection();
  return (
    <Badge
      variant="warning"
      size="sm"
      // The interface's words: the icon leads them, in an entry written in the other direction too.
      dir={direction}
      leadingIcon={<TriangleAlert strokeWidth={2} />}
      {...(id === undefined ? {} : { id })}
    >
      {intl.formatMessage({ id: "source.retracted" })}
    </Badge>
  );
}

/** Where a source is opened by itself: what its retraction means for the student, and what to do. */
export function RetractedNote() {
  const intl = useIntl();
  return (
    <p className="eulen-source-retracted">
      <TriangleAlert strokeWidth={2} aria-hidden="true" />
      <span>{intl.formatMessage({ id: "source.retracted.detail" })}</span>
    </p>
  );
}

/** Inside a line of text, where there is room for a sign alone: its words are for assistive technology. */
export function RetractedMark() {
  const intl = useIntl();
  return (
    <span className="eulen-source-retracted-mark">
      <TriangleAlert strokeWidth={2} aria-hidden="true" />
      <span className="eulen-visually-hidden">
        {intl.formatMessage({ id: "source.retracted" })}
      </span>
    </span>
  );
}
