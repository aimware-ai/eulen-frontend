import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useIntl } from "react-intl";
import { toast } from "../../components/toast/toast";
import { useApiClient } from "../../lib/api";
import { failureToast } from "../chat/failures";
import { actOnTask, isStanding, type Task, type TaskAction } from "./api";
import type { MessageId } from "./messages";
import { refreshTask } from "./queries";
import { whenOf } from "./schedule";

/** A task that paused itself after runs that failed: resuming it is the way on (§6.4). */
export function isSelfPaused(task: Task): boolean {
  return task.status === "paused" && task.consecutive_failures > 0;
}

/** A task handed off to run now has nothing to change: its one run is its whole schedule (K10). */
export function isChangeable(task: Task): boolean {
  return isStanding(task.status) && whenOf(task)?.mode !== "now";
}

/**
 * Pausing, resuming and ending a task (30-council-and-tasks.md §6.2, §6.4), the same from the list's row
 * and the task's own page: the backend's answer is kept, every reading of the tasks is taken again, and
 * a toast says what happened. A failure is said with Try again (not for ending, which is asked again
 * through its confirmation) and rejects, so a confirmation stays open.
 */
export function useTaskActions(task: Task): {
  act: (action: TaskAction) => Promise<void>;
  /** The action under way, for a control that shows it. */
  acting: TaskAction | null;
} {
  const intl = useIntl();
  const t = (id: MessageId) => intl.formatMessage({ id });
  const client = useApiClient();
  const queryClient = useQueryClient();
  const [acting, setActing] = useState<TaskAction | null>(null);

  const act = (action: TaskAction): Promise<void> => {
    setActing(action);
    return actOnTask(client, task.id, action).then(
      (updated) => {
        setActing(null);
        void refreshTask(queryClient, updated);
        toast({
          status: "success",
          title: t(
            action === "pause"
              ? "tasks.page.paused"
              : action === "resume"
                ? "tasks.page.resumed"
                : "tasks.page.ended",
          ),
        });
      },
      (error: unknown) => {
        setActing(null);
        toast(
          failureToast(
            error,
            intl,
            t("tasks.page.actionFailed"),
            action === "cancel" ? null : () => void act(action).catch(() => undefined),
            `task-${action}`,
          ),
        );
        throw error;
      },
    );
  };

  return { act, acting };
}
