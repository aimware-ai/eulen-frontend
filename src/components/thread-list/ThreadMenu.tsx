import { Archive, Ellipsis, PencilLine } from "lucide-react";
import { useIntl } from "react-intl";
import { Dropdown, DropdownContent, DropdownItem, DropdownTrigger } from "../dropdown";
import { Tooltip } from "../tooltip";

export interface ThreadMenuProps {
  /** The thread's title as shown, to name the button ("More for Thermo HW 3"). */
  title: string;
  onRename: () => void;
  onArchive: () => void;
  /** The button joins the list's one tab stop: 0 on the active row, −1 elsewhere. */
  tabIndex?: number | undefined;
  /** `xs` in a list row, `sm` in a header. Default `xs`. */
  size?: "xs" | "sm" | undefined;
  className?: string | undefined;
}

/**
 * A thread's actions for its creator (20-chat.md §5.2–§5.3): Rename and Archive, from a More button.
 * The same menu in the rail's row and in the open thread's header, so the actions are where the
 * student is. Archive acts at once; the screen offers Undo in a toast (W6, 08-interaction.md §7).
 */
export function ThreadMenu({
  title,
  onRename,
  onArchive,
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
        <DropdownItem icon={<PencilLine strokeWidth={2} />} onClick={onRename}>
          {intl.formatMessage({ id: "threadMenu.rename" })}
        </DropdownItem>
        <DropdownItem icon={<Archive strokeWidth={2} />} onClick={onArchive}>
          {intl.formatMessage({ id: "threadMenu.archive" })}
        </DropdownItem>
      </DropdownContent>
    </Dropdown>
  );
}
