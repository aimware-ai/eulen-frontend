import type { BadgeVariant } from "../../components/badge";
import { ApiError } from "../../lib/api";
import type { TaskRun } from "./api";
import type { MessageId, TasksMessageId } from "./messages";

/**
 * What the tasks' backend facts mean in the student's words (30-council-and-tasks.md §9): a task's state,
 * a run's outcome and cost, and where a refusal belongs in the form (B1, B3). A code the app has no words
 * for is never given a guessed cause (K15).
 */

export type Format = (id: MessageId, values?: Record<string, string | number>) => string;

const STATUS: Readonly<Record<string, { words: TasksMessageId; badge: BadgeVariant }>> = {
  active: { words: "tasks.status.active", badge: "success" },
  paused: { words: "tasks.status.paused", badge: "warning" },
  completed: { words: "tasks.status.completed", badge: "neutral" },
};

/**
 * A task's state as a badge; a state the app does not know reads as paused, never as running. A task the
 * student ended is never shown, so it has none (`isEnded`).
 */
export function taskStatusOf(status: string): { words: TasksMessageId; badge: BadgeVariant } {
  return STATUS[status] ?? { words: "tasks.status.paused", badge: "warning" };
}

// ---------- Refusals ----------

/** Where a refusal is said: at a field of the form, or above Save. */
export type RefusalField = "instruction" | "url" | "when" | "form";

/** Each refusal code (B1) the form words, where it is said, and its words. */
const REFUSALS: Readonly<Record<string, { field: RefusalField; words: TasksMessageId }>> = {
  monitoring_url_required: { field: "url", words: "tasks.refusal.monitoring_url_required" },
  monitoring_url_not_public: { field: "url", words: "tasks.refusal.monitoring_url_not_public" },
  deadline_required: { field: "when", words: "tasks.refusal.deadline_required" },
  recurrence_required: { field: "when", words: "tasks.refusal.recurrence_required" },
  recurrence_invalid: { field: "when", words: "tasks.refusal.recurrence_invalid" },
  recurrence_too_dense: { field: "when", words: "tasks.refusal.recurrence_too_dense" },
  local_time_nonexistent: { field: "when", words: "tasks.refusal.local_time_nonexistent" },
  no_future_occurrence: { field: "when", words: "tasks.refusal.no_future_occurrence" },
  lead_exceeds_deadline: { field: "when", words: "tasks.refusal.lead_exceeds_deadline" },
  run_now_not_allowed: { field: "when", words: "tasks.refusal.run_now_not_allowed" },
  task_limit_reached: { field: "form", words: "tasks.refusal.task_limit_reached" },
  timezone_invalid: { field: "form", words: "tasks.refusal.timezone_invalid" },
  task_not_editable: { field: "form", words: "tasks.refusal.task_not_editable" },
};

/**
 * A refusal the form can say in its own words, and where: the task's codes (`details.code` on
 * `invalid_scope`, B1) and `not_entitled`. Anything else is `null`, for the generic failure toast.
 */
export function refusalOf(error: unknown): { field: RefusalField; words: TasksMessageId } | null {
  if (!(error instanceof ApiError) || error.kind !== "http") return null;
  if (error.code === "not_entitled") return { field: "form", words: "tasks.refusal.not_entitled" };
  const code = error.details?.["code"];
  if (typeof code !== "string") return null;
  return REFUSALS[code] ?? null;
}

// ---------- A run's outcome ----------

/** Each failure code (B3) the app has words for. */
const FAILURES: Readonly<Record<string, TasksMessageId>> = {
  target_lost: "tasks.run.failure.target_lost",
  target_removed: "tasks.run.failure.target_removed",
  not_attempted: "tasks.run.failure.not_attempted",
  window_full: "tasks.run.failure.window_full",
  allowance_exhausted: "tasks.run.failure.allowance_exhausted",
  schedule_invalid: "tasks.run.failure.schedule_invalid",
  not_entitled: "tasks.run.failure.not_entitled",
  research_not_started: "tasks.run.failure.research_not_started",
  research_failed: "tasks.run.failure.research_failed",
  writing_failed: "tasks.run.failure.writing_failed",
  internal_error: "tasks.run.failure.internal_error",
  account_deleted: "tasks.run.failure.account_deleted",
  consent_required: "tasks.run.failure.consent_required",
  account_shut_out: "tasks.run.failure.account_shut_out",
  no_thread: "tasks.run.failure.no_thread",
};

/** What a run did, and the place its result is, when it has one. */
export interface RunOutcome {
  words: string;
  tone: "success" | "neutral" | "working" | "failure";
  /** The message the result was posted as: "Read it". */
  messageId: string | null;
  /** A launched research run still working: "Follow the research" leads to the conversation. */
  researching: boolean;
  /** The result itself, when it was not posted as a message. */
  excerpt: string | null;
}

/** A run's outcome in words (§6.4, §9), by its kind. */
export function outcomeOf(format: Format, kind: string, run: TaskRun): RunOutcome {
  const base = { messageId: null, researching: false, excerpt: null };
  if (run.failure_code !== null) {
    const words = format(FAILURES[run.failure_code] ?? "tasks.run.failure.unknown");
    return { ...base, words, tone: "failure" };
  }
  if (run.status === "running" && run.result_message_id === null && run.research_run_id === null) {
    return { ...base, words: format("tasks.run.running"), tone: "working" };
  }
  if (run.status === "failed" || run.failure_reason !== null) {
    return { ...base, words: format("tasks.run.failure.unknown"), tone: "failure" };
  }
  if (run.result_message_id !== null) {
    const words =
      kind === "deadline_prep"
        ? format("tasks.run.material")
        : kind === "parallel_research"
          ? format("tasks.run.report")
          : format("tasks.run.found");
    return { ...base, words, tone: "success", messageId: run.result_message_id };
  }
  if (run.research_run_id !== null) {
    return { ...base, words: format("tasks.run.researching"), tone: "working", researching: true };
  }
  if (run.result_excerpt !== null) {
    return {
      ...base,
      words: format("tasks.run.found"),
      tone: "success",
      excerpt: run.result_excerpt,
    };
  }
  return {
    ...base,
    words:
      kind === "recurring_monitoring"
        ? format("tasks.run.nothing")
        : format("tasks.run.nothingWritten"),
    tone: "neutral",
  };
}

/** What a run cost, where the backend recorded a figure: "Cost 0.4 credits", "No charge". */
export function costOf(format: Format, run: TaskRun): string | null {
  if (run.credits_settled === null) return null;
  const credits = Number(run.credits_settled);
  if (!Number.isFinite(credits)) return null;
  if (credits === 0) return format("tasks.run.free");
  return format("tasks.run.cost", { credits });
}
