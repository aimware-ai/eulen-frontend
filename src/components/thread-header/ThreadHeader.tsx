import { type ReactNode, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { useTextCut } from "../../lib/layout/cut";
import { InlineRename, type InlineRenameEnd } from "../inline-rename";
import { ThreadMenu } from "../thread-list";
import { Tooltip } from "../tooltip";
import "./thread-header.css";

export interface ThreadHeaderProps {
  /**
   * The thread's title; null while the backend has not named it yet ("Untitled"). Absent on a new
   * chat, which is titled "New chat".
   */
  title?: string | null | undefined;
  /** A new chat (`/`): no thread yet, so no menu. */
  newChat?: boolean | undefined;
  /** For a shared thread: its members, as an `AvatarGroup` named by the group. */
  members?: ReactNode;
  /** The reader created it: Rename and Archive (`creator_user_id`). */
  canManage?: boolean | undefined;
  onRename?: ((title: string) => void) | undefined;
  onArchive?: (() => void) | undefined;
  /** Shares the thread through a study group (its creator, a private thread). */
  onShare?: (() => void) | undefined;
  /** Stops sharing it (its creator, or the group's owner). */
  onUnshare?: (() => void) | undefined;
  /** Sets up a task whose results go to it, on a plan with tasks. */
  onMakeTask?: (() => void) | undefined;
  /** Goes over what the student missed in it. */
  onReviewMissed?: (() => void) | undefined;
  /** The course it is filed under, as a link to the course's page (46-courses.md §4.4). */
  course?: ReactNode;
  /** Takes it out of that course (its creator). */
  onLeaveCourse?: (() => void) | undefined;
  /**
   * The title's heading level. Default 1: in the app it is the page's one `h1`. A page that shows the
   * header inside its own outline (the design playground) lowers it.
   */
  headingLevel?: 1 | 2 | undefined;
}

/**
 * The open thread's header (components/ThreadHeader.md, 20-chat.md §5.3): the title as the page's one
 * `h1`, cut at one line with its whole in a tooltip on a fine pointer; a shared thread's members; and
 * for its creator the same menu as the rail's row, whose Rename edits the title in place here. In narrow
 * space the frame places it in the bar, between the rail's button and New chat.
 */
export function ThreadHeader({
  title,
  newChat = false,
  members,
  canManage = false,
  onRename,
  onArchive,
  onShare,
  onUnshare,
  onMakeTask,
  onReviewMissed,
  course,
  onLeaveCourse,
  headingLevel = 1,
}: ThreadHeaderProps) {
  const Heading = `h${headingLevel}` as const;
  const intl = useIntl();
  const heading = useRef<HTMLHeadingElement>(null);
  const [renaming, setRenaming] = useState(false);
  const shown = newChat
    ? intl.formatMessage({ id: "threadHeader.newChat" })
    : (title ?? intl.formatMessage({ id: "threadList.untitled" }));

  const cut = useTextCut(
    heading,
    `${shown}
${renaming}`,
  );

  const endRename = (next: string | null, end: InlineRenameEnd) => {
    setRenaming(false);
    if (next !== null) onRename?.(next);
    // After Enter or Escape, back to the heading, which takes focus for this moment only (WCAG
    // 2.4.3); after a click elsewhere, focus stays where the student put it.
    if (end === "key") requestAnimationFrame(() => heading.current?.focus());
  };

  return (
    <div className="eulen-thread-header">
      {renaming ? (
        <InlineRename
          size="md"
          value={title ?? ""}
          label={intl.formatMessage({ id: "threadMenu.titleLabel" })}
          onSave={(next, end) => endRename(next, end)}
          onCancel={(end) => endRename(null, end)}
        />
      ) : (
        <Tooltip label={shown} side="bottom" disabled={!cut}>
          <Heading
            ref={heading}
            className="eulen-thread-header-title"
            dir="auto"
            tabIndex={-1}
            data-untitled={!newChat && title === null ? "" : undefined}
          >
            {shown}
          </Heading>
        </Tooltip>
      )}
      {course && !renaming ? <div className="eulen-thread-header-course">{course}</div> : null}
      {members ? <div className="eulen-thread-header-members">{members}</div> : null}
      {!newChat &&
      !renaming &&
      ((canManage && onRename && onArchive) ||
        onShare ||
        onUnshare ||
        onMakeTask ||
        onReviewMissed ||
        onLeaveCourse) ? (
        <ThreadMenu
          size="sm"
          title={shown}
          onRename={canManage && onRename ? () => setRenaming(true) : undefined}
          onArchive={canManage ? onArchive : undefined}
          onShare={onShare}
          onUnshare={onUnshare}
          onMakeTask={onMakeTask}
          onReviewMissed={onReviewMissed}
          onLeaveCourse={onLeaveCourse}
        />
      ) : null}
    </div>
  );
}
