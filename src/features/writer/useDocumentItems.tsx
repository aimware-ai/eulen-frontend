import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Copy, GalleryVerticalEnd, MessageSquareText } from "lucide-react";
import type { RefObject } from "react";
import { useIntl } from "react-intl";
import { DropdownItem } from "../../components/dropdown";
import { toast } from "../../components/toast/toast";
import { useApiClient } from "../../lib/api";
import { isolate } from "../../lib/i18n/isolate";
import { useFreeAnswer } from "../capabilities";
import { failureToast } from "../chat/failures";
import { useFilingMenu } from "../courses/FilingMenu";
import { NEW_DRAFT, useDraftActions } from "../drafts";
import { copyDocument, type DocumentSummary, fileDocument, type WriterDocument } from "./api";
import { documentKey, refreshLists } from "./queries";
import { useT } from "./words";

/** The longest title the backend takes (`CreateDocumentRequest.title`). */
const MAX_TITLE = 300;

/** Nothing is waiting to be saved: a document in the list, not open. */
const SAVED = () => Promise.resolve(true);

/**
 * What a document's menu offers whether it is a row or open (32-writer.md §4.1): ask about it, make cards
 * from it, copy it, and its course. Each reads the document as it is stored, so an open one is saved
 * first. `picker` goes beside the menu, which is gone by the time a course is chosen.
 */
export function useDocumentItems(
  document: Pick<DocumentSummary, "id" | "title" | "course_id">,
  trigger: RefObject<HTMLElement | null>,
  open: { saved: () => Promise<boolean> } | null,
) {
  const t = useT();
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const drafts = useDraftActions();
  // With the free answer used, a question or a set would be refused.
  const refused = useFreeAnswer() === "used";
  const { id, title } = document;
  const saved = open?.saved ?? SAVED;

  const onceSaved = (then: () => void) => {
    void saved().then((ok) => {
      if (ok) then();
      else {
        toast({ status: "failure", title: t("writer.document.unsaved"), id: `writer-use-${id}` });
      }
    });
  };

  const file = async (course: string | null) => {
    const filed = await fileDocument(client, id, course);
    queryClient.setQueryData<WriterDocument>(documentKey(id), (previous) =>
      previous === undefined ? undefined : { ...previous, course_id: filed.course_id },
    );
    void refreshLists(queryClient);
  };
  const filing = useFilingMenu(
    {
      id,
      title,
      courses: document.course_id === null ? [] : [document.course_id],
      home: "writer",
      add: file,
      takeOut: () => file(null),
    },
    trigger,
  );

  const show = (documentId: string) =>
    void navigate({ to: "/writer/$documentId", params: { documentId } });

  const copy = () => {
    const toastId = `writer-copy-${id}`;
    // The copy's own words are kept whole: a title at its limit gives up its end, not "(copy)".
    const spare = MAX_TITLE - t("writer.copy.title", { title: "" }).length;
    const named = t("writer.copy.title", { title: title.slice(0, spare).trimEnd() });
    toast({ id: toastId, title: t("writer.copy.making") });
    copyDocument(client, id, named).then(
      (made) => {
        void refreshLists(queryClient);
        if (open !== null) {
          show(made.id);
          toast({
            id: toastId,
            status: "success",
            title: t("writer.copy.done", { title: isolate(made.title) }),
          });
          return;
        }
        toast({
          id: toastId,
          status: "success",
          title: t("writer.copy.done", { title: isolate(made.title) }),
          action: { label: t("writer.copy.open"), onAction: () => show(made.id) },
        });
      },
      (error: unknown) => toast(failureToast(error, intl, t("writer.copy.failed"), copy, toastId)),
    );
  };

  return {
    items: (
      <>
        <DropdownItem
          icon={<MessageSquareText strokeWidth={2} />}
          disabled={refused}
          onClick={() =>
            onceSaved(() => {
              // Its scope replaces any the new chat's draft had; the words already typed there stay.
              drafts.update(NEW_DRAFT, (draft) => ({
                ...draft,
                scope: { kind: "document", items: [{ id, label: title }] },
              }));
              void navigate({ to: "/" });
            })
          }
        >
          {t("writer.document.ask")}
        </DropdownItem>
        <DropdownItem
          icon={<GalleryVerticalEnd strokeWidth={2} />}
          onClick={() =>
            onceSaved(
              () =>
                void navigate({
                  to: "/cards/new",
                  search: {
                    from: "document",
                    id,
                    ...(document.course_id === null ? {} : { course: document.course_id }),
                  },
                }),
            )
          }
        >
          {t("writer.document.cards")}
        </DropdownItem>
        <DropdownItem icon={<Copy strokeWidth={2} />} onClick={() => onceSaved(copy)}>
          {t("writer.copy")}
        </DropdownItem>
        {filing.items}
      </>
    ),
    picker: filing.picker,
  };
}
