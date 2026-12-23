import { z } from "../../lib/api/zod";
import { threadSchema } from "../conversation/api";
import { pictureSchema, presenceSchema } from "../people/api";
import type { ApiClient } from "../../lib/api";

/**
 * A student's study groups, their members, invites, shared threads and reports, as `eulen-backend`
 * serves them (§16.5, §16.6; `eulen/agent/router.py`, `eulen/agent/schemas.py`). A member carries the
 * name, picture and presence every other response that names a person by id is shown by.
 */

const timestamp = z.iso.datetime({ offset: true });

export const GROUP_ROLE = z.enum(["owner", "contributor", "reader"]);
export type GroupRole = z.output<typeof GROUP_ROLE>;

/** The roles an invite may admit at: never `owner`, which has no succession (§16.5). */
export type InviteRole = Exclude<GroupRole, "owner">;

export const studyGroupSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  owner_user_id: z.uuid(),
  role: GROUP_ROLE,
  open_reports: z.number().int().nonnegative().nullable(),
  members_may_steer_others: z.boolean(),
});
export type StudyGroup = z.output<typeof studyGroupSchema>;

export const memberSchema = z.object({
  group_id: z.uuid(),
  user_id: z.uuid(),
  role: GROUP_ROLE,
  display_name: z.string().nullable(),
  picture: pictureSchema.nullable(),
  presence: presenceSchema,
});
export type Member = z.output<typeof memberSchema>;

const inviteSchema = z.object({ token: z.string(), expires_at: timestamp });
export type Invite = z.output<typeof inviteSchema>;

const openInviteSchema = z.object({
  id: z.uuid(),
  role: GROUP_ROLE,
  created_at: timestamp,
  expires_at: timestamp,
});
export type OpenInvite = z.output<typeof openInviteSchema>;

const invitePreviewSchema = z.object({
  group_name: z.string(),
  owner_display_name: z.string().nullable(),
  role: GROUP_ROLE,
  expires_at: timestamp,
  member_count: z.number().int().nonnegative(),
  already_member: z.boolean(),
});
export type InvitePreview = z.output<typeof invitePreviewSchema>;

const groupThreadPageSchema = z.object({
  threads: z.array(threadSchema),
  /** The last thread's `created_at` when another page may follow, else null. */
  next_cursor: z.string().nullable(),
});
export type GroupThreadPage = z.output<typeof groupThreadPageSchema>;

/** A card set shared with the group: what it is and whose, never what it was made from. */
const groupCardSetSchema = z.object({
  card_set_id: z.uuid(),
  title: z.string(),
  kind: z.string(),
  card_count: z.number().int().nonnegative(),
  shared_by_user_id: z.uuid(),
  shared_at: timestamp,
});
export type GroupCardSet = z.output<typeof groupCardSetSchema>;

const groupCardSetPageSchema = z.object({
  card_sets: z.array(groupCardSetSchema),
  next_cursor: z.string().nullable(),
});
export type GroupCardSetPage = z.output<typeof groupCardSetPageSchema>;

const groupCardSchema = z.object({
  id: z.uuid(),
  kind: z.string(),
  prompt: z.string(),
  answer: z.string(),
  choices: z.array(z.string()).nullable(),
  explanation: z.string().nullable(),
});
export type GroupCard = z.output<typeof groupCardSchema>;

const reportSchema = z.object({
  id: z.uuid(),
  group_id: z.uuid(),
  thread_id: z.uuid(),
  message_id: z.uuid(),
  reporter_user_id: z.uuid(),
  reported_user_id: z.uuid(),
  note: z.string().nullable(),
  /** How a closed report ended; "unknown" where the backend stored an outcome it cannot read. */
  resolution: z.enum(["member_removed", "dismissed", "unknown"]).nullable(),
  resolved_at: timestamp.nullable(),
  created_at: timestamp,
  /** The reported words as the owner can read them now; null where the message was hidden. */
  message_text: z.string().nullable(),
  thread_title: z.string().nullable(),
});
export type Report = z.output<typeof reportSchema>;

function withSignal(signal: AbortSignal | undefined): { signal?: AbortSignal } {
  return signal === undefined ? {} : { signal };
}

function groupPath(groupId: string, rest = ""): string {
  return `/v1/study-groups/${encodeURIComponent(groupId)}${rest}`;
}

/** Every live group the account belongs to, newest first, whatever its plan is now. */
export function fetchStudyGroups(client: ApiClient, signal?: AbortSignal): Promise<StudyGroup[]> {
  return client.request({
    method: "GET",
    path: "/v1/study-groups",
    schema: z.array(studyGroupSchema),
    ...withSignal(signal),
  });
}

/** A new group, owned by the caller: a plan that creates groups (`not_entitled`), at most 10. */
export function createGroup(client: ApiClient, name: string, key: string): Promise<StudyGroup> {
  return client.request({
    method: "POST",
    path: "/v1/study-groups",
    body: { name },
    schema: studyGroupSchema,
    idempotencyKey: key,
  });
}

/** The owner's settings: the group's name, and whether members may steer each other's answers. */
export function updateGroup(
  client: ApiClient,
  groupId: string,
  change: { name?: string; members_may_steer_others?: boolean },
  key: string,
): Promise<StudyGroup> {
  return client.request({
    method: "PATCH",
    path: groupPath(groupId),
    body: change,
    schema: studyGroupSchema,
    idempotencyKey: key,
  });
}

/** The owner deletes the group. Idempotent. */
export function deleteGroup(client: ApiClient, groupId: string): Promise<undefined> {
  return client.request({ method: "DELETE", path: groupPath(groupId), schema: z.undefined() });
}

/**
 * A group's members, oldest membership first. A member whose plan paused groups is refused
 * `not_entitled`; a group that is gone, or not theirs, `not_found`.
 */
export function fetchMembers(
  client: ApiClient,
  groupId: string,
  signal?: AbortSignal,
): Promise<Member[]> {
  return client.request({
    method: "GET",
    path: groupPath(groupId, "/members"),
    schema: z.array(memberSchema),
    ...withSignal(signal),
  });
}

/** The owner removes a member, or a member names themselves to leave. */
export function removeMember(
  client: ApiClient,
  groupId: string,
  userId: string,
): Promise<undefined> {
  return client.request({
    method: "DELETE",
    path: groupPath(groupId, `/members/${encodeURIComponent(userId)}`),
    schema: z.undefined(),
  });
}

/** A new single-use invite; its token is in this answer only. */
export function createInvite(
  client: ApiClient,
  groupId: string,
  role: InviteRole,
  key: string,
): Promise<Invite> {
  return client.request({
    method: "POST",
    path: groupPath(groupId, "/invites"),
    body: { role },
    schema: inviteSchema,
    idempotencyKey: key,
  });
}

/** The owner's invites still able to admit someone, never their tokens. */
export function fetchInvites(
  client: ApiClient,
  groupId: string,
  signal?: AbortSignal,
): Promise<OpenInvite[]> {
  return client.request({
    method: "GET",
    path: groupPath(groupId, "/invites"),
    schema: z.array(openInviteSchema),
    ...withSignal(signal),
  });
}

/** Withdraws an invite nobody has used. Idempotent. */
export function revokeInvite(
  client: ApiClient,
  groupId: string,
  inviteId: string,
): Promise<undefined> {
  return client.request({
    method: "DELETE",
    path: groupPath(groupId, `/invites/${encodeURIComponent(inviteId)}`),
    schema: z.undefined(),
  });
}

/** What an invite admits to, read without using it. `not_found` for one that no longer works. */
export function previewInvite(
  client: ApiClient,
  token: string,
  signal?: AbortSignal,
): Promise<InvitePreview> {
  return client.request({
    method: "POST",
    path: "/v1/study-groups/invites/preview",
    body: { token },
    schema: invitePreviewSchema,
    ...withSignal(signal),
  });
}

/**
 * Uses an invite: the caller becomes a member. `not_found` for one that no longer works,
 * `already_member` (with the group's id) for a member, `not_entitled` for a plan that does not join.
 */
export function joinGroup(client: ApiClient, token: string, key: string): Promise<Member> {
  return client.request({
    method: "POST",
    path: "/v1/study-groups/join",
    body: { token },
    schema: memberSchema,
    idempotencyKey: key,
  });
}

/** A page of the threads shared through the group, newest first. */
export function fetchGroupThreads(
  client: ApiClient,
  groupId: string,
  cursor: string | null,
  signal?: AbortSignal,
): Promise<GroupThreadPage> {
  const query = cursor === null ? "" : `?cursor=${encodeURIComponent(cursor)}`;
  return client.request({
    method: "GET",
    path: groupPath(groupId, `/threads${query}`),
    schema: groupThreadPageSchema,
    ...withSignal(signal),
  });
}

/** Shares one of the caller's own threads through the group. Idempotent. */
export function shareThread(client: ApiClient, groupId: string, threadId: string) {
  return client.request({
    method: "PUT",
    path: groupPath(groupId, `/threads/${encodeURIComponent(threadId)}`),
    schema: threadSchema,
  });
}

/** Makes a shared thread private again: its creator's call, or the owner's. */
export function unshareThread(
  client: ApiClient,
  groupId: string,
  threadId: string,
): Promise<undefined> {
  return client.request({
    method: "DELETE",
    path: groupPath(groupId, `/threads/${encodeURIComponent(threadId)}`),
    schema: z.undefined(),
  });
}

/** A page of the card sets shared with the group, the last shared first. */
export function fetchGroupCardSets(
  client: ApiClient,
  groupId: string,
  cursor: string | null,
  signal?: AbortSignal,
): Promise<GroupCardSetPage> {
  const query = cursor === null ? "" : `?cursor=${encodeURIComponent(cursor)}`;
  return client.request({
    method: "GET",
    path: groupPath(groupId, `/card-sets${query}`),
    schema: groupCardSetPageSchema,
    ...withSignal(signal),
  });
}

/** A shared set's cards, to read: nobody's schedule or answers. */
export function fetchGroupCards(
  client: ApiClient,
  groupId: string,
  setId: string,
  signal?: AbortSignal,
): Promise<GroupCard[]> {
  return client.request({
    method: "GET",
    path: groupPath(groupId, `/card-sets/${encodeURIComponent(setId)}/cards`),
    schema: z.array(groupCardSchema),
    ...withSignal(signal),
  });
}

/** Shares one of the caller's own sets with the group. Idempotent. */
export function shareCardSet(
  client: ApiClient,
  groupId: string,
  setId: string,
): Promise<GroupCardSet> {
  return client.request({
    method: "PUT",
    path: groupPath(groupId, `/card-sets/${encodeURIComponent(setId)}`),
    schema: groupCardSetSchema,
  });
}

/** Stops sharing a set: whoever shared it, or the group's owner. Copies already made stay. */
export function unshareCardSet(
  client: ApiClient,
  groupId: string,
  setId: string,
): Promise<undefined> {
  return client.request({
    method: "DELETE",
    path: groupPath(groupId, `/card-sets/${encodeURIComponent(setId)}`),
    schema: z.undefined(),
  });
}

/** Adds a copy of a shared set to the caller's own, and answers with its id. One copy per `key`. */
export function copyCardSet(
  client: ApiClient,
  groupId: string,
  setId: string,
  key: string,
): Promise<string> {
  return client
    .request({
      method: "POST",
      path: groupPath(groupId, `/card-sets/${encodeURIComponent(setId)}/copy`),
      schema: z.object({ card_set_id: z.uuid() }),
      idempotencyKey: key,
    })
    .then((copy) => copy.card_set_id);
}

/** The groups one of the caller's own sets is shared with. */
export function fetchGroupsOfCardSet(
  client: ApiClient,
  setId: string,
  signal?: AbortSignal,
): Promise<string[]> {
  return client.request({
    method: "GET",
    path: `/v1/card-sets/${encodeURIComponent(setId)}/study-groups`,
    schema: z.array(z.uuid()),
    ...withSignal(signal),
  });
}

/** Reports someone else's message to the group's owner. Reporting it twice files one report. */
export function reportMessage(
  client: ApiClient,
  groupId: string,
  messageId: string,
  note: string | null,
  key: string,
): Promise<Report> {
  return client.request({
    method: "POST",
    path: groupPath(groupId, "/reports"),
    body: note === null ? { message_id: messageId } : { message_id: messageId, note },
    schema: reportSchema,
    idempotencyKey: key,
  });
}

/** The group's reports, for its owner. */
export function fetchReports(
  client: ApiClient,
  groupId: string,
  signal?: AbortSignal,
): Promise<Report[]> {
  return client.request({
    method: "GET",
    path: groupPath(groupId, "/reports"),
    schema: z.array(reportSchema),
    ...withSignal(signal),
  });
}

/** The owner keeps the reported member. */
export function dismissReport(
  client: ApiClient,
  groupId: string,
  reportId: string,
  key: string,
): Promise<Report> {
  return client.request({
    method: "POST",
    path: groupPath(groupId, `/reports/${encodeURIComponent(reportId)}/dismiss`),
    schema: reportSchema,
    idempotencyKey: key,
  });
}
