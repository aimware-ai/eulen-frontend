import {
  Ellipsis,
  FileDown,
  MessageSquareText,
  PencilLine,
  SquareArrowOutUpRight,
  Trash2,
} from "lucide-react";
import { useRef } from "react";
import { useIntl } from "react-intl";
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownSeparator,
  DropdownSub,
  DropdownSubTrigger,
  DropdownTrigger,
} from "../../components/dropdown";
import { Tooltip } from "../../components/tooltip";
import type { Filed } from "../courses/filing";
import { useFilingMenu } from "../courses/FilingMenu";
import type { ReferenceFormat } from "./api";

export interface ItemMenuProps {
  /** The item's title as shown, to name the button ("More for Lecture 4"). */
  title: string;
  /** Opens the item's page; absent on the page itself. */
  onOpen?: (() => void) | undefined;
  /** Absent while the item cannot be asked about yet (a file still being read, or failed). */
  onAsk?: (() => void) | undefined;
  /** Exports the item's citation. */
  onExport?: ((format: ReferenceFormat) => void) | undefined;
  /** Renames in place; on the item's page only. */
  onRename?: (() => void) | undefined;
  /** The item as filing under a course needs it: adds the course actions. */
  filing?: Filed | undefined;
  /**
   * Removes it from the Library. Absent on a course's page, where taking it out of the course is what
   * leaves the list, and the Library keeps it.
   */
  onRemove?: (() => void) | undefined;
  size?: "xs" | "sm" | undefined;
  className?: string | undefined;
}

/**
 * An item's actions (26-library.md §4.1, B2), the same in a row and on the item's page: Open, Ask about
 * this, Export citation, Rename (on the page), its course, Remove. Remove acts at once; the page offers
 * Undo.
 */
export function ItemMenu({
  title,
  onOpen,
  onAsk,
  onExport,
  onRename,
  filing,
  onRemove,
  size = "xs",
  className,
}: ItemMenuProps) {
  const intl = useIntl();
  const trigger = useRef<HTMLButtonElement>(null);
  const { items: filingItems, picker } = useFilingMenu(filing, trigger);
  return (
    <>
      <Dropdown>
        <Tooltip label={intl.formatMessage({ id: "threadMenu.moreShort" })}>
          <DropdownTrigger
            ref={trigger}
            variant="ghost"
            size={size}
            iconOnly
            label={intl.formatMessage({ id: "library.more" }, { title })}
            {...(className === undefined ? {} : { className })}
          >
            <Ellipsis strokeWidth={2} />
          </DropdownTrigger>
        </Tooltip>
        <DropdownContent align="end" width="14rem">
          {onOpen === undefined ? null : (
            <DropdownItem icon={<SquareArrowOutUpRight strokeWidth={2} />} onClick={onOpen}>
              {intl.formatMessage({ id: "library.open" })}
            </DropdownItem>
          )}
          {onAsk === undefined ? null : (
            <DropdownItem icon={<MessageSquareText strokeWidth={2} />} onClick={onAsk}>
              {intl.formatMessage({ id: "library.ask" })}
            </DropdownItem>
          )}
          {onExport === undefined ? null : (
            <DropdownSub>
              <DropdownSubTrigger icon={<FileDown strokeWidth={2} />}>
                {intl.formatMessage({ id: "library.export.citation" })}
              </DropdownSubTrigger>
              <DropdownContent>
                <DropdownItem onClick={() => onExport("bibtex")}>
                  <span dir="ltr">{intl.formatMessage({ id: "library.export.bibtex" })}</span>
                </DropdownItem>
                <DropdownItem onClick={() => onExport("ris")}>
                  <span dir="ltr">{intl.formatMessage({ id: "library.export.ris" })}</span>
                </DropdownItem>
              </DropdownContent>
            </DropdownSub>
          )}
          {onRename === undefined ? null : (
            <DropdownItem icon={<PencilLine strokeWidth={2} />} onClick={onRename}>
              {intl.formatMessage({ id: "library.rename" })}
            </DropdownItem>
          )}
          {filingItems}
          {onRemove === undefined ? null : (
            <>
              <DropdownSeparator />
              <DropdownItem
                icon={<Trash2 strokeWidth={2} />}
                variant="destructive"
                onClick={onRemove}
              >
                {intl.formatMessage({ id: "library.remove" })}
              </DropdownItem>
            </>
          )}
        </DropdownContent>
      </Dropdown>
      {picker}
    </>
  );
}
