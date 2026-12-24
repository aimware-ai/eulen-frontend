import { Ellipsis, LogOut, PencilLine, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { useIntl } from "react-intl";
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownTrigger,
} from "../../components/dropdown";
import { ConfirmModal } from "../../components/modal";
import { toast } from "../../components/toast/toast";
import { Tooltip } from "../../components/tooltip";
import { isolate } from "../../lib/i18n/isolate";
import { failureToast } from "../chat/failures";
import type { StudyGroup } from "./api";
import { useGroupActions } from "./useStudyGroups";

export interface GroupMenuProps {
  group: StudyGroup;
  /** The student's own id: leaving a group removes them from it. */
  userId: string;
  /** Renames in place; on the group's page only. */
  onRename?: (() => void) | undefined;
  /** After leaving or deleting, once the backend has it: the group's page leaves for the list. */
  onGone?: (() => void) | undefined;
  /**
   * In the list: where focus goes once the group's row has left it, asked for as leaving or deleting is
   * confirmed.
   */
  focusAfterGone?: (() => HTMLElement | null) | undefined;
}

/**
 * A group's menu (24-study-groups.md §4.2, §4.3), the same in the list's row and in the group's header:
 * Rename (in the header) and Delete group for the owner, Leave group for everyone else, each of the last
 * two behind its confirmation.
 */
export function GroupMenu({ group, userId, onRename, onGone, focusAfterGone }: GroupMenuProps) {
  const intl = useIntl();
  const { deleteGroup, removeMember } = useGroupActions();
  const [confirming, setConfirming] = useState<"leave" | "delete" | null>(null);
  const focusAfter = useRef<HTMLElement | null>(null);

  const go = (
    leave: () => Promise<unknown>,
    done: "groups.leave.done" | "groups.delete.done",
    failed: "groups.leave.failed" | "groups.delete.failed",
    toastId: string,
  ) => {
    // Found now: the list is read again before the backend's answer is passed on, and the row's
    // neighbours cannot be read from it once it has left.
    focusAfter.current = focusAfterGone?.() ?? null;
    return leave().then(
      () => {
        toast({
          id: toastId,
          status: "success",
          title: intl.formatMessage({ id: done }, { group: isolate(group.name) }),
        });
        onGone?.();
      },
      (error: unknown) => {
        focusAfter.current = null;
        toast(failureToast(error, intl, intl.formatMessage({ id: failed }), null));
        throw error;
      },
    );
  };

  return (
    <>
      <Dropdown>
        <Tooltip label={intl.formatMessage({ id: "threadMenu.moreShort" })}>
          <DropdownTrigger
            variant="ghost"
            size="sm"
            iconOnly
            // The name in its own direction inside the sentence (CLAUDE.md §5).
            label={intl.formatMessage({ id: "groups.menu" }, { group: isolate(group.name) })}
          >
            <Ellipsis strokeWidth={2} />
          </DropdownTrigger>
        </Tooltip>
        <DropdownContent align="end" width="12rem">
          {group.role === "owner" ? (
            <>
              {onRename === undefined ? null : (
                <DropdownItem icon={<PencilLine strokeWidth={2} />} onClick={onRename}>
                  {intl.formatMessage({ id: "groups.rename" })}
                </DropdownItem>
              )}
              <DropdownItem
                icon={<Trash2 strokeWidth={2} />}
                variant="destructive"
                onClick={() => setConfirming("delete")}
              >
                {intl.formatMessage({ id: "groups.delete" })}
              </DropdownItem>
            </>
          ) : (
            <DropdownItem
              icon={<LogOut strokeWidth={2} />}
              variant="destructive"
              onClick={() => setConfirming("leave")}
            >
              {intl.formatMessage({ id: "groups.leave" })}
            </DropdownItem>
          )}
        </DropdownContent>
      </Dropdown>
      <ConfirmModal
        open={confirming === "leave"}
        onOpenChange={(open) => setConfirming(open ? "leave" : null)}
        title={intl.formatMessage({ id: "groups.leave.title" }, { group: isolate(group.name) })}
        description={intl.formatMessage({ id: "groups.leave.description" })}
        confirmLabel={intl.formatMessage({ id: "groups.leave" })}
        pendingLabel={intl.formatMessage({ id: "groups.leave.pending" })}
        onConfirm={() =>
          go(
            () => removeMember({ groupId: group.id, userId }),
            "groups.leave.done",
            "groups.leave.failed",
            "groups-left",
          )
        }
        finalFocus={focusAfter}
      />
      <ConfirmModal
        open={confirming === "delete"}
        onOpenChange={(open) => setConfirming(open ? "delete" : null)}
        title={intl.formatMessage({ id: "groups.delete.title" }, { group: isolate(group.name) })}
        description={intl.formatMessage({ id: "groups.delete.description" })}
        confirmLabel={intl.formatMessage({ id: "groups.delete" })}
        pendingLabel={intl.formatMessage({ id: "groups.delete.pending" })}
        onConfirm={() =>
          go(
            () => deleteGroup({ groupId: group.id }),
            "groups.delete.done",
            "groups.delete.failed",
            "groups-deleted",
          )
        }
        finalFocus={focusAfter}
      />
    </>
  );
}
