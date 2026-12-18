import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useIntl } from "react-intl";
import { toast } from "../../components/toast/toast";
import { useApiClient } from "../../lib/api";
import { failureToast } from "../chat/failures";
import { actOnTask, isEnded, isStanding, type Task, type TaskAction } from "./api";
import type { MessageId } from "./messages";
import { dropFromLists, forgetTask, refreshTask } from "./queries";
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
 * and the task's own page: every reading of the tasks is taken again, and a toast says what happened. A
 * paused or resumed task's new state is kept as the backend answered it. An ended task (one the student
 * ended, or one the backend answers is ended) is gone from the student's tasks, so nothing of it is kept.
 * From its own page, `leaveOnEnd` takes them back to the list first, so the page is never left showing it,
 * and the lists are drawn without it from the first moment. From its row, the row leaves when the list is
 * read again, which is after its confirmation has closed and handed focus on. A failure is said with Try
 * again (not for ending, which is asked again through its confirmation) and rejects, so a confirmation
 * stays open.
 */
export function useTaskActions(
  task: Task,
  leaveOnEnd?: () => Promise<unknown>,
): {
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
      async (updated) => {
        setActing(null);
        // What the backend answers is what is so: a task it reports ended is an ended task, whatever was
        // asked of it (it may have been ended elsewhere since this view was drawn).
        const ended = action === "cancel" || isEnded(updated.status);
        const title = t(
          ended
            ? "tasks.page.ended"
            : action === "pause"
              ? "tasks.page.paused"
              : "tasks.page.resumed",
        );
        if (ended) {
          toast({ status: "success", title });
          if (leaveOnEnd !== undefined) {
            // This page does not read the lists, so they can lose the task before it is left.
            dropFromLists(queryClient, task.id);
            await leaveOnEnd();
          }
          void forgetTask(queryClient, task.id);
          return;
        }
        void refreshTask(queryClient, updated);
        toast({ status: "success", title });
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
