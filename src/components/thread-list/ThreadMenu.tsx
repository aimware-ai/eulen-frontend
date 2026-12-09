import {
  Archive,
  Ellipsis,
  ListChecks,
  MessagesSquare,
  PencilLine,
  Share2,
  Undo2,
} from "lucide-react";
import { useIntl } from "react-intl";
import { Dropdown, DropdownContent, DropdownItem, DropdownTrigger } from "../dropdown";
import { Tooltip } from "../tooltip";

export interface ThreadMenuProps {
  /** The thread's title as shown, to name the button ("More for Thermo HW 3"). */
  title: string;
  /** Each action is offered when it is given: the thread's creator renames and archives it. */
  onRename?: (() => void) | undefined;
  onArchive?: (() => void) | undefined;
  /** Shares a private thread through a study group: its creator's (24-study-groups.md §4.6). */
  onShare?: (() => void) | undefined;
  /** Makes a shared thread private again: its creator's, or the group's owner's. */
  onUnshare?: (() => void) | undefined;
  /** Asks Council with this conversation as context (28-council-and-tasks.md §7.1): on a plan with it. */
  onAskCouncil?: (() => void) | undefined;
  /** Sets up a task whose results go to this conversation (§7.1): on a plan with tasks. */
  onMakeTask?: (() => void) | undefined;
  /** The button joins the list's one tab stop: 0 on the active row, −1 elsewhere. */
  tabIndex?: number | undefined;
  /** `xs` in a list row, `sm` in a header. Default `xs`. */
  size?: "xs" | "sm" | undefined;
  className?: string | undefined;
}

/**
 * A thread's actions (20-chat.md §5.2–§5.3): Rename and Archive for its creator, Council and a task from
 * it where the plan has them (28-council-and-tasks.md §7.1), and sharing through a study group
 * (24-study-groups.md §4.6), from a More button.
 * The same menu in the rail's row and in the open thread's header, so the actions are where the
 * student is. Archive acts at once; the screen offers Undo in a toast (W6, 08-interaction.md §7).
 */
export function ThreadMenu({
  title,
  onRename,
  onArchive,
  onShare,
  onUnshare,
  onAskCouncil,
  onMakeTask,
  tabIndex,
  size = "xs",
  className,
}: ThreadMenuProps) {
  const intl = useIntl();
  const label = intl.formatMessage({ id: "threadMenu.more" }, { title });
  return (
    <Dropdown>
      <Tooltip label={intl.formatMessage({ id: "threadMenu.moreShort" })}>
        <DropdownTrigger
          variant="ghost"
          size={size}
          iconOnly
          label={label}
          {...(tabIndex === undefined ? {} : { tabIndex })}
          {...(className === undefined ? {} : { className })}
        >
          <Ellipsis strokeWidth={2} />
        </DropdownTrigger>
      </Tooltip>
      <DropdownContent align="end" width="12rem">
        {onRename === undefined ? null : (
          <DropdownItem icon={<PencilLine strokeWidth={2} />} onClick={onRename}>
            {intl.formatMessage({ id: "threadMenu.rename" })}
          </DropdownItem>
        )}
        {onAskCouncil === undefined ? null : (
          <DropdownItem icon={<MessagesSquare strokeWidth={2} />} onClick={onAskCouncil}>
            {intl.formatMessage({ id: "threadMenu.askCouncil" })}
          </DropdownItem>
        )}
        {onMakeTask === undefined ? null : (
          <DropdownItem icon={<ListChecks strokeWidth={2} />} onClick={onMakeTask}>
            {intl.formatMessage({ id: "threadMenu.makeTask" })}
          </DropdownItem>
        )}
        {onShare === undefined ? null : (
          <DropdownItem icon={<Share2 strokeWidth={2} />} onClick={onShare}>
            {intl.formatMessage({ id: "threadMenu.share" })}
          </DropdownItem>
        )}
        {onUnshare === undefined ? null : (
          <DropdownItem icon={<Undo2 strokeWidth={2} />} onClick={onUnshare}>
            {intl.formatMessage({ id: "threadMenu.unshare" })}
          </DropdownItem>
        )}
        {onArchive === undefined ? null : (
          <DropdownItem icon={<Archive strokeWidth={2} />} onClick={onArchive}>
            {intl.formatMessage({ id: "threadMenu.archive" })}
          </DropdownItem>
        )}
      </DropdownContent>
    </Dropdown>
  );
}
