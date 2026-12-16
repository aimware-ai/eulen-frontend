import { useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useIntl } from "react-intl";
import { InlineRename } from "../../components/inline-rename";
import { toast } from "../../components/toast/toast";
import { useMe } from "../preferences/usePreferences";
import { failureToast } from "../chat/failures";
import { GROUP_NAME_MAX } from "./CreateGroupModal";
import { GroupMenu } from "./GroupMenu";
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
  const { update } = useGroupActions();
  const back = useBackToGroups();
  const heading = useRef<HTMLHeadingElement>(null);
  const [renaming, setRenaming] = useState(false);
  const group = groups.data?.find((each) => each.id === groupId);
  const title = group?.name ?? intl.formatMessage({ id: "groups.title" });

  const rename = (name: string) => {
    if (group === undefined) return;
    update({ groupId, change: { name }, key: crypto.randomUUID() }).catch((error: unknown) =>
      toast(failureToast(error, intl, intl.formatMessage({ id: "groups.rename.failed" }), null)),
    );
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
        <GroupMenu group={group} userId={me.id} onRename={() => setRenaming(true)} onGone={back} />
      )}
    </div>
  );
}
