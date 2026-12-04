import { z } from "../../lib/api/zod";
import { pictureSchema, presenceSchema } from "../people/api";
import type { ApiClient } from "../../lib/api";

/**
 * A student's study groups and their members, as `eulen-backend` serves them (§16.5, §16.6;
 * `eulen/agent/schemas.py` `StudyGroupResponse`, `MemberResponse`). A member carries the name, picture
 * and presence every other response that names a person by id is shown by.
 */

export const GROUP_ROLE = z.enum(["owner", "contributor", "reader"]);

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

/** Every live group the account belongs to, newest first, whatever its plan is now. */
export function fetchStudyGroups(client: ApiClient, signal?: AbortSignal): Promise<StudyGroup[]> {
  return client.request({
    method: "GET",
    path: "/v1/study-groups",
    schema: z.array(studyGroupSchema),
    ...(signal === undefined ? {} : { signal }),
  });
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
    path: `/v1/study-groups/${encodeURIComponent(groupId)}/members`,
    schema: z.array(memberSchema),
    ...(signal === undefined ? {} : { signal }),
  });
}
