import { useNavigate } from "@tanstack/react-router";
import { Ellipsis, LogOut, PencilLine, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { useIntl } from "react-intl";
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownTrigger,
} from "../../components/dropdown";
import { InlineRename } from "../../components/inline-rename";
import { ConfirmModal } from "../../components/modal";
import { toast } from "../../components/toast/toast";
import { Tooltip } from "../../components/tooltip";
import { useMe } from "../preferences/usePreferences";
import { failureToast } from "../chat/failures";
import { GROUP_NAME_MAX } from "./CreateGroupModal";
import { useGroupActions, useStudyGroups } from "./useStudyGroups";

/** After leaving or deleting: the Study groups page, its heading taking focus (24-study-groups.md §7). */
function useBackToGroups() {
  const navigate = useNavigate();
  return () =>
    void navigate({ to: "/groups" }).then(() =>
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>(".eulen-thread-header-title")?.focus(),
      ),
    );
}

/**
 * A group's header (24-study-groups.md §4.3): its name as the page's `h1`, and a menu: Rename and Delete
 * group for the owner, Leave group for everyone else.
 */
export function GroupTitle({ groupId }: { groupId: string }) {
  const intl = useIntl();
  const groups = useStudyGroups();
  const me = useMe().data;
  const { update, deleteGroup, removeMember } = useGroupActions();
  const back = useBackToGroups();
  const heading = useRef<HTMLHeadingElement>(null);
  const [renaming, setRenaming] = useState(false);
  const [confirming, setConfirming] = useState<"leave" | "delete" | null>(null);
  const group = groups.data?.find((each) => each.id === groupId);
  const title = group?.name ?? intl.formatMessage({ id: "groups.title" });

  const rename = (name: string) => {
    if (group === undefined) return;
    update({ groupId, change: { name }, key: crypto.randomUUID() }).catch((error: unknown) =>
      toast(failureToast(error, intl, intl.formatMessage({ id: "groups.rename.failed" }), null)),
    );
  };

  const fail = (id: "groups.leave.failed" | "groups.delete.failed") => (error: unknown) => {
    toast(failureToast(error, intl, intl.formatMessage({ id }), null));
    throw error;
  };

  return (
    <div className="eulen-thread-header">
      {renaming && group !== undefined ? (
        <InlineRename
          size="md"
          value={group.name}
          label={intl.formatMessage({ id: "groups.rename.label" })}
          maxLength={GROUP_NAME_MAX}
          onSave={(name, end) => {
            setRenaming(false);
            rename(name);
            if (end === "key") requestAnimationFrame(() => heading.current?.focus());
          }}
          onCancel={(end) => {
            setRenaming(false);
            if (end === "key") requestAnimationFrame(() => heading.current?.focus());
          }}
        />
      ) : (
        <h1 ref={heading} className="eulen-thread-header-title" dir="auto" tabIndex={-1}>
          {title}
        </h1>
      )}
      {group === undefined || me === undefined || renaming ? null : (
        <>
          <Dropdown>
            <Tooltip label={intl.formatMessage({ id: "threadMenu.moreShort" })}>
              <DropdownTrigger
                variant="ghost"
                size="sm"
                iconOnly
                label={intl.formatMessage({ id: "groups.menu" }, { group: group.name })}
              >
                <Ellipsis strokeWidth={2} />
              </DropdownTrigger>
            </Tooltip>
            <DropdownContent align="end" width="12rem">
              {group.role === "owner" ? (
                <>
                  <DropdownItem
                    icon={<PencilLine strokeWidth={2} />}
                    onClick={() => setRenaming(true)}
                  >
                    {intl.formatMessage({ id: "groups.rename" })}
                  </DropdownItem>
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
            title={intl.formatMessage({ id: "groups.leave.title" }, { group: group.name })}
            description={intl.formatMessage({ id: "groups.leave.description" })}
            confirmLabel={intl.formatMessage({ id: "groups.leave" })}
            pendingLabel={intl.formatMessage({ id: "groups.leave.pending" })}
            onConfirm={() =>
              removeMember({ groupId, userId: me.id }).then(() => {
                toast({
                  id: "groups-left",
                  status: "success",
                  title: intl.formatMessage({ id: "groups.leave.done" }, { group: group.name }),
                });
                back();
              }, fail("groups.leave.failed"))
            }
          />
          <ConfirmModal
            open={confirming === "delete"}
            onOpenChange={(open) => setConfirming(open ? "delete" : null)}
            title={intl.formatMessage({ id: "groups.delete.title" }, { group: group.name })}
            description={intl.formatMessage({ id: "groups.delete.description" })}
            confirmLabel={intl.formatMessage({ id: "groups.delete" })}
            pendingLabel={intl.formatMessage({ id: "groups.delete.pending" })}
            onConfirm={() =>
              deleteGroup({ groupId }).then(() => {
                toast({
                  id: "groups-deleted",
                  status: "success",
                  title: intl.formatMessage({ id: "groups.delete.done" }, { group: group.name }),
                });
                back();
              }, fail("groups.delete.failed"))
            }
          />
        </>
      )}
    </div>
  );
}
