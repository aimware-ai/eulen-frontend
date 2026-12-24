import { useNavigate } from "@tanstack/react-router";
import { CircleStop, Ellipsis, MessageSquareText, Pause, PencilLine, Play } from "lucide-react";
import { useRef, useState } from "react";
import { useIntl } from "react-intl";
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownSeparator,
  DropdownTrigger,
} from "../../components/dropdown";
import { ConfirmModal } from "../../components/modal";
import { Tooltip } from "../../components/tooltip";
import { isolate } from "../../lib/i18n/isolate";
import { isChangeable, useTaskActions } from "./actions";
import { isStanding, type Task } from "./api";
import type { MessageId } from "./messages";

export interface TaskMenuProps {
  task: Task;
  /**
   * Where focus goes once an ended task's row has left the standing ones, asked for as ending is
   * confirmed.
   */
  focusAfterEnd: () => HTMLElement | null;
}

/**
 * A task's actions in its row (30-council-and-tasks.md §6.2): what its page offers (§6.4), with the same
 * words and the same confirmation before ending. Pause or Resume, Change, Open conversation, End task;
 * a task that is over keeps only the way to its conversation, and no menu when it has none.
 */
export function TaskMenu({ task, focusAfterEnd }: TaskMenuProps) {
  const intl = useIntl();
  const t = (id: MessageId, values?: Record<string, string>) => intl.formatMessage({ id }, values);
  const navigate = useNavigate();
  const { act } = useTaskActions(task);
  const [confirming, setConfirming] = useState(false);
  const focusAfter = useRef<HTMLElement | null>(null);
  const standing = isStanding(task.status);
  const threadId = task.thread_id;
  if (!standing && threadId === null) return null;

  const end = () => {
    // Found now: the row's neighbours cannot be read from it once it has left the list.
    focusAfter.current = focusAfterEnd();
    return act("cancel").catch((error: unknown) => {
      focusAfter.current = null;
      throw error;
    });
  };

  return (
    <>
      <Dropdown>
        <Tooltip label={t("threadMenu.moreShort")}>
          <DropdownTrigger
            variant="ghost"
            size="sm"
            iconOnly
            // Isolated, so an instruction in the other direction cannot reorder the words around it.
            label={t("tasks.menu", { title: isolate(task.instruction) })}
          >
            <Ellipsis strokeWidth={2} />
          </DropdownTrigger>
        </Tooltip>
        <DropdownContent align="end" width="14rem">
          {task.status === "active" ? (
            <DropdownItem
              icon={<Pause strokeWidth={2} />}
              onClick={() => void act("pause").catch(() => undefined)}
            >
              {t("tasks.page.pause")}
            </DropdownItem>
          ) : null}
          {task.status === "paused" ? (
            <DropdownItem
              icon={<Play strokeWidth={2} />}
              onClick={() => void act("resume").catch(() => undefined)}
            >
              {t("tasks.page.resume")}
            </DropdownItem>
          ) : null}
          {isChangeable(task) ? (
            <DropdownItem
              icon={<PencilLine strokeWidth={2} />}
              onClick={() =>
                void navigate({ to: "/tasks/$taskId/edit", params: { taskId: task.id } })
              }
            >
              {t("tasks.page.change")}
            </DropdownItem>
          ) : null}
          {threadId === null ? null : (
            <DropdownItem
              icon={<MessageSquareText strokeWidth={2} />}
              onClick={() => void navigate({ to: "/chat/$threadId", params: { threadId } })}
            >
              {t("tasks.page.open")}
            </DropdownItem>
          )}
          {standing ? (
            <>
              <DropdownSeparator />
              <DropdownItem
                icon={<CircleStop strokeWidth={2} />}
                variant="destructive"
                onClick={() => setConfirming(true)}
              >
                {t("tasks.page.end")}
              </DropdownItem>
            </>
          ) : null}
        </DropdownContent>
      </Dropdown>
      {standing ? (
        <ConfirmModal
          open={confirming}
          onOpenChange={setConfirming}
          title={t("tasks.page.end.title")}
          description={t("tasks.page.end.body")}
          confirmLabel={t("tasks.page.end.confirm")}
          pendingLabel={t("tasks.page.end.pending")}
          cancelLabel={t("tasks.page.end.keep")}
          onConfirm={end}
          finalFocus={focusAfter}
        />
      ) : null}
    </>
  );
}
