import { useIntl } from "react-intl";
import { AvatarGroup } from "../../components/avatar";
import { ThreadHeader } from "../../components/thread-header";
import { useThreadDetail } from "../conversation";
import { PersonAvatar } from "../people/PersonAvatar";
import { useMe } from "../preferences/usePreferences";
import { useGroupMembers, useStudyGroups } from "../study-groups/useStudyGroups";
import type { WorkspacePlace } from "./routing";
import { useThreadActions } from "./threadActions";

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

  return (
    <ThreadHeader
      title={thread.title}
      members={
        thread.study_group_id === null ? undefined : <Members groupId={thread.study_group_id} />
      }
      canManage={me !== undefined && thread.creator_user_id === me.id}
      onRename={(title) => actions.renameThread(thread.id, title)}
      onArchive={() => actions.archiveThread(thread.id)}
    />
  );
}
