/**
 * The three kinds of task (`TaskKind`, eulen-backend `eulen/agent/models.py`). Apart from `api.ts` so
 * the address check of `/tasks/new` (`search.ts`), which loads with the route tree, carries this alone
 * and not the API's schemas.
 */
export const TASK_KINDS = ["recurring_monitoring", "deadline_prep", "parallel_research"] as const;
export type TaskKind = (typeof TASK_KINDS)[number];

export function isTaskKind(value: string): value is TaskKind {
  return (TASK_KINDS as readonly string[]).includes(value);
}
