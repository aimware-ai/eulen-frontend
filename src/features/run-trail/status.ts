import type { RunStatus } from "../../components/run-status";
import type { RunOutcome } from "./follow-store";

/**
 * A job's status as the card draws it, from the thread's reading and, sooner, from its own stream: its
 * end, or its first step, which shows it running though the reading still says queued (the thread's
 * news of its start can come before the page listened for it, and the next is a round's end).
 */
export function runStatus(status: string, outcome: RunOutcome | null, started = false): RunStatus {
  if (outcome !== null) {
    if (outcome.kind === "done") return "completed";
    return outcome.kind === "stopped" ? "cancelled" : "failed";
  }
  if (status === "queued" && started) return "running";
  return status === "queued" ||
    status === "running" ||
    status === "completed" ||
    status === "cancelled"
    ? status
    : "failed";
}
