import { useNavigate } from "@tanstack/react-router";
import { useIntl } from "react-intl";
import { toast } from "../../components/toast/toast";
import { surfaceAccess, useCapabilities } from "../capabilities";
import { useArchiveThread, useRenameThread, useRestoreThread } from "../conversation";
import { failureToast, inToast } from "./failures";

/**
 * Renaming, archiving and restoring a thread, the same from the rail's row and the thread's header
 * (20-chat.md §5.2, §5.3; W6). Each speaks through the mutation's promise rather than a per-call
 * callback, so what it says still arrives when the control that started it is gone (archiving the
 * open thread leaves its header for the new chat).
 */
export function useThreadActions(openThreadId: string | null) {
  const intl = useIntl();
  const navigate = useNavigate();
  const rename = useRenameThread();
  const archive = useArchiveThread();
  const restore = useRestoreThread();

  const renameThread = (threadId: string, title: string) => {
    rename
      .mutateAsync({ threadId, title })
      .catch((error: unknown) =>
        toast(
          failureToast(
            error,
            intl,
            intl.formatMessage({ id: "chat.rename.failed" }),
            () => renameThread(threadId, title),
            `rename-${threadId}`,
          ),
        ),
      );
  };

  /** Undo, from the archive's toast: the toast says it is restoring, then that it did, in place. */
  const restoreThread = (threadId: string) => {
    const id = `archive-${threadId}`;
    inToast(id, restore.mutateAsync(threadId), {
      pending: intl.formatMessage({ id: "chat.restoring" }),
      success: intl.formatMessage({ id: "chat.restored" }),
      failure: (error) =>
        failureToast(
          error,
          intl,
          intl.formatMessage({ id: "chat.restore.failed" }),
          () => restoreThread(threadId),
          id,
        ),
    });
  };

  const archiveThread = (threadId: string) => {
    archive.mutateAsync(threadId).then(
      () =>
        toast({
          id: `archive-${threadId}`,
          title: intl.formatMessage({ id: "chat.archived" }),
          action: {
            label: intl.formatMessage({ id: "chat.undo" }),
            onAction: () => restoreThread(threadId),
          },
        }),
      (error: unknown) =>
        toast(
          failureToast(
            error,
            intl,
            intl.formatMessage({ id: "chat.archive.failed" }),
            () => archiveThread(threadId),
            `archive-${threadId}`,
          ),
        ),
    );
    // Archiving the open thread goes to the new chat (doc 19 §3).
    if (threadId === openThreadId) void navigate({ to: "/" });
  };

  /**
   * Brings back a thread archived earlier (from the archive's list, or the archived thread's banner):
   * said in a toast of its own, since no archive toast is open to say it in. Resolves whether it worked.
   */
  const bringBack = (threadId: string): Promise<boolean> =>
    restore.mutateAsync(threadId).then(
      () => {
        toast({
          id: `restore-${threadId}`,
          status: "success",
          title: intl.formatMessage({ id: "chat.restored" }),
        });
        return true;
      },
      (error: unknown) => {
        toast(
          failureToast(
            error,
            intl,
            intl.formatMessage({ id: "chat.restore.failed" }),
            () => void bringBack(threadId),
            `restore-${threadId}`,
          ),
        );
        return false;
      },
    );

  return { renameThread, archiveThread, bringBack };
}

/**
 * Handing a thread to Council or to a task (30-council-and-tasks.md §7.1), from the same menu: each is
 * offered only where the plan in force includes it, and leads to its page with the thread named there.
 */
export function useThreadHandOffs(): {
  askCouncil: ((threadId: string) => void) | undefined;
  makeTask: ((threadId: string) => void) | undefined;
} {
  const navigate = useNavigate();
  const capabilities = useCapabilities().data;
  return {
    askCouncil:
      surfaceAccess(capabilities, "council") === "entitled"
        ? (threadId) => void navigate({ to: "/council", search: { thread: threadId } })
        : undefined,
    makeTask:
      surfaceAccess(capabilities, "agent_tasks") === "entitled"
        ? (threadId) => void navigate({ to: "/tasks/new", search: { thread: threadId } })
        : undefined,
  };
}
