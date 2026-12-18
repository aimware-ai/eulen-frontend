import type { CharacterState } from "../../components/eulen-character";
import type { Task, TaskRun } from "./api";

/**
 * Eulen's state on a task's page (docs/design/17-character.md §9), from what the backend says of the
 * task and its newest run, and nothing else:
 * - a run under way is work (`working`);
 * - a task that could not run lately, or that its failures paused, is a problem (`failed`);
 * - a task paused by the student or by the plan rests until it is resumed (`sleeping`);
 * - a task that finished its work is done (`completed`);
 * - an active task between runs has nothing under way (`idle`).
 * A status this client does not know reads as nothing under way, never as work. A task the student ended
 * is never drawn (`isEnded`).
 */
export function taskCharacter(
  task: Pick<Task, "status" | "consecutive_failures">,
  latest: Pick<TaskRun, "status"> | undefined,
  dormant: boolean,
): CharacterState {
  if (latest?.status === "running") return "working";
  if (task.status === "active" || task.status === "paused") {
    if (task.consecutive_failures > 0) return "failed";
    if (task.status === "paused" || dormant) return "sleeping";
    return "idle";
  }
  if (task.status === "completed") return "completed";
  return "idle";
}
