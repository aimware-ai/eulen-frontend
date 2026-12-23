import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useIntl } from "react-intl";
import { toast } from "../../components/toast/toast";
import { useApiClient } from "../../lib/api";
import { failureToast, inToast } from "../chat/failures";
import { useFollowedExport } from "../exports/follow";
import { deleteDocument, restoreDocument } from "./api";
import { documentKey, refreshLists } from "./queries";
import { isolate } from "../../lib/i18n/isolate";
import { useT } from "./words";

/** Brings a deleted document back, from the Undo or from the ones deleted lately. */
export function useRestoreDocument() {
  const t = useT();
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const restore = (id: string, title: string): Promise<unknown> => {
    const toastId = `writer-delete-${id}`;
    const restoring = restoreDocument(client, id).then(() => refreshLists(queryClient));
    inToast(toastId, restoring, {
      pending: t("writer.restoring"),
      success: t("writer.restored", { title: isolate(title) }),
      failure: (error) =>
        failureToast(
          error,
          intl,
          t("writer.restore.failed"),
          () => void restore(id, title),
          toastId,
        ),
    });
    // The toast says how it went; whoever waits only needs to know it is over.
    return restoring.catch(() => undefined);
  };
  return restore;
}

/**
 * Deleting a document, undone from its toast (31-writer-architecture.md W6): the backend keeps a deleted
 * document and can bring it back, so deleting asks nothing first (`CLAUDE.md` §4.3: prefer undo). The
 * same from the list's row and the document's own menu; from the document, the list is shown.
 */
export function useDeleteDocument() {
  const t = useT();
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const restore = useRestoreDocument();

  const remove = (id: string, title: string, leave: boolean) => {
    const toastId = `writer-delete-${id}`;
    deleteDocument(client, id).then(
      () => {
        queryClient.removeQueries({ queryKey: documentKey(id) });
        void refreshLists(queryClient);
        toast({
          id: toastId,
          title: t("writer.deleted", { title: isolate(title) }),
          action: { label: t("writer.undo"), onAction: () => void restore(id, title) },
        });
      },
      (error: unknown) =>
        toast(
          failureToast(
            error,
            intl,
            t("writer.delete.failed"),
            () => remove(id, title, false),
            toastId,
          ),
        ),
    );
    if (leave) void navigate({ to: "/writer" });
  };

  return remove;
}

/** The formats a document of each kind is exported in (eulen-backend `exports.DOCUMENT_FORMATS`). */
export const EXPORT_FORMATS: Readonly<
  Record<string, readonly ("docx" | "pdf" | "xlsx" | "csv" | "pptx")[]>
> = {
  doc: ["docx", "pdf"],
  sheet: ["xlsx", "csv"],
  slides: ["pptx", "pdf"],
};

/** Asks for a file of the document, follows it, and downloads it, in one toast (the Library's way). */
export function useDocumentExport() {
  const t = useT();
  const intl = useIntl();
  const follow = useFollowedExport(intl);
  return (id: string, format: string) =>
    follow({
      toastId: `writer-export-${id}-${format}`,
      body: { subject_kind: "document", subject_id: id, format },
      words: {
        making: t("writer.export.making"),
        done: t("writer.export.done"),
        failed: t("writer.export.failed"),
        expired: t("writer.export.expired"),
        notMade: t("writer.export.notMade"),
        tryAgain: t("writer.tryAgain"),
      },
    });
}
