import { z } from "../../lib/api/zod";
import type { ApiClient } from "../../lib/api";

/**
 * Eulen's skills, as `eulen-backend` serves them (`eulen/agent/router.py` `/v1/skills`): the library by
 * category, in the account's language, the same on every plan; and the skills a draft names, which is
 * free and deterministic, so it may be asked on every pause in typing.
 */

const skillSchema = z.object({ id: z.string(), name: z.string(), description: z.string() });

export const skillLibrarySchema = z.object({
  categories: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      skills: z.array(skillSchema),
      /** Ways to work through a conversation: for a chat message only, never a report or a task. */
      chat_only: z.boolean().default(false),
    }),
  ),
});
export type SkillLibrary = z.output<typeof skillLibrarySchema>;

const skillMatchSchema = z.object({ skills: z.array(z.string()) });

export function fetchSkills(client: ApiClient, signal?: AbortSignal): Promise<SkillLibrary> {
  return client.request({
    method: "GET",
    path: "/v1/skills",
    schema: skillLibrarySchema,
    ...(signal === undefined ? {} : { signal }),
  });
}

/** The skills `text` asks for by name, at most one per category, in the order named. */
export async function matchSkills(
  client: ApiClient,
  text: string,
  signal?: AbortSignal,
): Promise<readonly string[]> {
  const answer = await client.request({
    method: "POST",
    path: "/v1/skills/match",
    automatic: true,
    body: { text },
    schema: skillMatchSchema,
    // Nothing is stored or charged: asking again is harmless, so it may be retried.
    idempotencyKey: crypto.randomUUID(),
    ...(signal === undefined ? {} : { signal }),
  });
  return answer.skills;
}
