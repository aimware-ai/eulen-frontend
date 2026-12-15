import { useState } from "react";
import { useIntl } from "react-intl";
import { AvatarGroup } from "../../components/avatar";
import { ThreadHeader } from "../../components/thread-header";
import { useThreadDetail } from "../conversation";
import { PersonAvatar } from "../people/PersonAvatar";
import { useMe } from "../preferences/usePreferences";
import { ShareModal, UnshareModal } from "../study-groups/ShareDialogs";
import { useGroupMembers, useStudyGroups } from "../study-groups/useStudyGroups";
import type { WorkspacePlace } from "./routing";
import { useThreadActions, useThreadHandOffs } from "./threadActions";

/** A shared thread's group, as an avatar group named by the group (20-chat.md §5.3). */
function Members({ groupId }: { groupId: string }) {
  const intl = useIntl();
  const groups = useStudyGroups();
  const members = useGroupMembers(groupId);
  const group = groups.data?.find((each) => each.id === groupId);
  if (members.data === undefined) return null;
  return (
    <AvatarGroup
      size="sm"
      max={4}
      aria-label={
        group === undefined
          ? intl.formatMessage({ id: "chat.members" })
          : intl.formatMessage({ id: "chat.members.named" }, { group: group.name })
      }
    >
      {members.data.map((member) => (
        <PersonAvatar key={member.user_id} person={member} showPresence={false} size="sm" />
      ))}
    </AvatarGroup>
  );
}

/** The open thread's header: its title, a shared thread's members, and its menu for its creator. */
export function ThreadTitle({ place }: { place: WorkspacePlace & { threadId: string } }) {
  const intl = useIntl();
  const detail = useThreadDetail(place.threadId, place.branch);
  const me = useMe().data;
  const actions = useThreadActions(place.threadId);
  const handOffs = useThreadHandOffs();
  const groups = useStudyGroups().data;
  const [sharing, setSharing] = useState<"share" | "unshare" | null>(null);
  const thread = detail.data?.thread;
  if (thread === undefined) {
    // The conversation says why in place; the header names what is happening meanwhile.
    return (
      <ThreadHeader
        title={intl.formatMessage({
          id: detail.isPending ? "chat.thread.opening" : "chat.thread.unavailable",
        })}
      />
    );
  }

  const creator = me !== undefined && thread.creator_user_id === me.id;
  const group =
    thread.study_group_id === null
      ? undefined
      : groups?.find((each) => each.id === thread.study_group_id);
  // Sharing (24-study-groups.md §4.6): the creator shares a private thread when they are in a group;
  // the creator or the group's owner stops sharing a shared one.
  const mayShare = creator && thread.study_group_id === null && (groups?.length ?? 0) > 0;
  const mayUnshare =
    group !== undefined && (creator || (me !== undefined && group.owner_user_id === me.id));

  return (
    <>
      <ThreadHeader
        title={thread.title}
        members={
          thread.study_group_id === null ? undefined : <Members groupId={thread.study_group_id} />
        }
        canManage={me !== undefined && thread.creator_user_id === me.id}
        onRename={(title) => actions.renameThread(thread.id, title)}
        onArchive={() => actions.archiveThread(thread.id)}
        onShare={mayShare ? () => setSharing("share") : undefined}
        onUnshare={mayUnshare ? () => setSharing("unshare") : undefined}
        onAskCouncil={
          handOffs.askCouncil === undefined ? undefined : () => handOffs.askCouncil?.(thread.id)
        }
        // A task's results go to its conversation, which must be the student's own (POST /v1/tasks).
        onMakeTask={
          handOffs.makeTask === undefined || !creator
            ? undefined
            : () => handOffs.makeTask?.(thread.id)
        }
      />
      {mayShare && groups !== undefined ? (
        <ShareModal
          open={sharing === "share"}
          onOpenChange={(open) => setSharing(open ? "share" : null)}
          threadId={thread.id}
          groups={groups}
        />
      ) : null}
      {mayUnshare ? (
        <UnshareModal
          open={sharing === "unshare"}
          onOpenChange={(open) => setSharing(open ? "unshare" : null)}
          threadId={thread.id}
          group={group}
        />
      ) : null}
    </>
  );
}
