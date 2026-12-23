import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useIntl } from "react-intl";
import { useApiClient } from "../../lib/api";
import { THREADS_KEY, threadKey } from "../conversation";
import { useMe } from "../preferences/usePreferences";
import {
  createGroup,
  createInvite,
  deleteGroup,
  dismissReport,
  fetchGroupThreads,
  fetchInvites,
  fetchMembers,
  fetchReports,
  fetchStudyGroups,
  type GroupThreadPage,
  type InviteRole,
  type Member,
  removeMember,
  reportMessage,
  revokeInvite,
  shareThread,
  type StudyGroup,
  unshareThread,
  updateGroup,
} from "./api";
import { memberName } from "./words";

/** Every query about study groups starts here, so a change to any group can refresh them all. */
export const GROUPS_KEY = ["study-groups"] as const;

const groupKey = (groupId: string) => [...GROUPS_KEY, groupId] as const;

/** The account's study groups: the query's state, for a caller that shows loading and failure. */
export function useStudyGroups() {
  const client = useApiClient();
  return useQuery({
    queryKey: GROUPS_KEY,
    queryFn: ({ signal }) => fetchStudyGroups(client, signal),
  });
}

/** One group's members, with their names, pictures and presence as last shown. */
export function useGroupMembers(groupId: string | null) {
  const client = useApiClient();
  return useQuery({
    queryKey: [...GROUPS_KEY, groupId, "members"],
    queryFn: ({ signal }) => {
      if (groupId === null) throw new Error("not enabled");
      return fetchMembers(client, groupId, signal);
    },
    enabled: groupId !== null,
  });
}

/** Who a person is to this student: "You", their name, or the words for a former member. */
export function useNameOf(members: Member[] | undefined) {
  const intl = useIntl();
  const me = useMe().data;
  return (userId: string): string => {
    if (me !== undefined && userId === me.id)
      return intl.formatMessage({ id: "groups.member.you" });
    const member = members?.find((each) => each.user_id === userId);
    if (member === undefined) return intl.formatMessage({ id: "groups.member.former" });
    return memberName(member.display_name, intl);
  };
}

/** The threads shared through a group, newest first, a page at a time. */
export function useGroupThreads(groupId: string) {
  const client = useApiClient();
  return useInfiniteQuery({
    queryKey: [...groupKey(groupId), "threads"],
    queryFn: ({ pageParam, signal }) => fetchGroupThreads(client, groupId, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (page: GroupThreadPage) => page.next_cursor,
  });
}

/** The owner's open invites. */
export function useGroupInvites(groupId: string, enabled: boolean) {
  const client = useApiClient();
  return useQuery({
    queryKey: [...groupKey(groupId), "invites"],
    queryFn: ({ signal }) => fetchInvites(client, groupId, signal),
    enabled,
  });
}

/** The owner's reports. */
export function useGroupReports(groupId: string, enabled: boolean) {
  const client = useApiClient();
  return useQuery({
    queryKey: [...groupKey(groupId), "reports"],
    queryFn: ({ signal }) => fetchReports(client, groupId, signal),
    enabled,
  });
}

type GroupChange = { name?: string; members_may_steer_others?: boolean };

/**
 * The writes on groups. Each settles by reading again what it changed: who is in a group, what is
 * shared into it and its reports are decided by the backend, under the group's lock (§16.5.1).
 */
export function useGroupActions() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const refreshGroups = () => queryClient.invalidateQueries({ queryKey: GROUPS_KEY });
  const refreshGroupsAndThreads = () =>
    Promise.all([refreshGroups(), queryClient.invalidateQueries({ queryKey: THREADS_KEY })]);
  const refreshThread = (threadId: string) =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: threadKey(threadId) }),
      refreshGroupsAndThreads(),
    ]);
  const refreshPart = (groupId: string, part: "invites" | "reports") =>
    queryClient.invalidateQueries({ queryKey: [...groupKey(groupId), part] });

  const create = useMutation({
    mutationFn: ({ name, key }: { name: string; key: string }) => createGroup(client, name, key),
    onSuccess: (group) => {
      queryClient.setQueryData<StudyGroup[]>(GROUPS_KEY, (groups) =>
        groups === undefined ? [group] : [group, ...groups.filter((each) => each.id !== group.id)],
      );
    },
  });

  const update = useMutation({
    mutationFn: ({ groupId, change, key }: { groupId: string; change: GroupChange; key: string }) =>
      updateGroup(client, groupId, change, key),
    onSuccess: (group) => {
      queryClient.setQueryData<StudyGroup[]>(GROUPS_KEY, (groups) =>
        groups?.map((each) => (each.id === group.id ? group : each)),
      );
    },
  });

  const remove = useMutation({
    mutationFn: ({ groupId }: { groupId: string }) => deleteGroup(client, groupId),
    // Its shared threads went back to the people who started them.
    onSettled: refreshGroupsAndThreads,
  });

  const removeMemberMutation = useMutation({
    mutationFn: ({ groupId, userId }: { groupId: string; userId: string }) =>
      removeMember(client, groupId, userId),
    onSettled: refreshGroupsAndThreads,
  });

  const invite = useMutation({
    mutationFn: ({ groupId, role, key }: { groupId: string; role: InviteRole; key: string }) =>
      createInvite(client, groupId, role, key),
    onSettled: (_answer, _error, { groupId }) => refreshPart(groupId, "invites"),
  });

  const revoke = useMutation({
    mutationFn: ({ groupId, inviteId }: { groupId: string; inviteId: string }) =>
      revokeInvite(client, groupId, inviteId),
    onSettled: (_answer, _error, { groupId }) => refreshPart(groupId, "invites"),
  });

  const share = useMutation({
    mutationFn: ({ groupId, threadId }: { groupId: string; threadId: string }) =>
      shareThread(client, groupId, threadId),
    onSettled: (_answer, _error, { threadId }) => refreshThread(threadId),
  });

  const unshare = useMutation({
    mutationFn: ({ groupId, threadId }: { groupId: string; threadId: string }) =>
      unshareThread(client, groupId, threadId),
    onSettled: (_answer, _error, { threadId }) => refreshThread(threadId),
  });

  const report = useMutation({
    mutationFn: ({
      groupId,
      messageId,
      note,
      key,
    }: {
      groupId: string;
      messageId: string;
      note: string | null;
      key: string;
    }) => reportMessage(client, groupId, messageId, note, key),
    onSettled: (_answer, _error, { groupId }) =>
      Promise.all([refreshPart(groupId, "reports"), refreshGroups()]),
  });

  const dismiss = useMutation({
    mutationFn: ({ groupId, reportId, key }: { groupId: string; reportId: string; key: string }) =>
      dismissReport(client, groupId, reportId, key),
    onSettled: (_answer, _error, { groupId }) =>
      Promise.all([refreshPart(groupId, "reports"), refreshGroups()]),
  });

  return {
    create: create.mutateAsync,
    update: update.mutateAsync,
    deleteGroup: remove.mutateAsync,
    removeMember: removeMemberMutation.mutateAsync,
    invite: invite.mutateAsync,
    revoke: revoke.mutateAsync,
    share: share.mutateAsync,
    unshare: unshare.mutateAsync,
    report: report.mutateAsync,
    dismiss: dismiss.mutateAsync,
  };
}
