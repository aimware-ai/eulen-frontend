import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Ellipsis, FileDown, Pencil, Trash2, Users } from "lucide-react";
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
import { toast } from "../../components/toast/toast";
import { Tooltip } from "../../components/tooltip";
import { useApiClient } from "../../lib/api";
import { isolate } from "../../lib/i18n/isolate";
import { failureToast } from "../chat/failures";
import { useFilingMenu } from "../courses/FilingMenu";
import { useFollowedExport } from "../exports/follow";
import { useStudyGroups } from "../study-groups/useStudyGroups";
import { type CardSet, deleteSet, fileSet } from "./api";
import { attemptsKey, cardsKey, refreshCards, setKey } from "./queries";
import { RenameDialog } from "./RenameDialog";
import { ShareSetDialog } from "./ShareSetDialog";
import { useT } from "./words";

export interface SetMenuProps {
  set: CardSet;
  /**
   * In the list: where focus goes once a deleted set's row has left it, asked for as the deletion is
   * confirmed. Without it (the set's own page), deleting leaves for the list.
   */
  focusAfterDelete?: () => HTMLElement | null;
}

/**
 * A set's menu (29-flashcards.md §4.1, §4.2), the same in the list's row and on the set's page: Rename,
 * Export as CSV, its course, its groups for a student who posts in any, and Delete set behind a confirmation (F11).
 */
export function SetMenu({ set, focusAfterDelete }: SetMenuProps) {
  const t = useT();
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const follow = useFollowedExport(intl);
  const [confirming, setConfirming] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [sharing, setSharing] = useState(false);
  // Sharing is posting to the group: its owner's, or a member's who can write (24-study-groups.md §2).
  const groups = (useStudyGroups().data ?? []).filter((group) => group.role !== "reader");
  const focusAfter = useRef<HTMLElement | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const save = async (course: string | null) => {
    queryClient.setQueryData(setKey(set.id), await fileSet(client, set.id, course));
    void refreshCards(queryClient);
  };
  const filing = useFilingMenu(
    {
      id: set.id,
      title: set.title,
      courses: set.course_id === null ? [] : [set.course_id],
      home: "cards",
      add: save,
      takeOut: () => save(null),
    },
    trigger,
  );

  const exportCsv = () =>
    follow({
      toastId: `cards-export-${set.id}`,
      body: { subject_kind: "card_set", subject_id: set.id, format: "csv" },
      words: {
        making: t("cards.exporting"),
        done: t("cards.export.done"),
        failed: t("cards.export.failed"),
        expired: t("cards.export.expired"),
        notMade: t("cards.export.notMade"),
        tryAgain: t("cards.tryAgain"),
      },
    });

  const remove = async () => {
    // Found now: the row's neighbours cannot be read from it once it has left the list.
    focusAfter.current = focusAfterDelete?.() ?? null;
    try {
      await deleteSet(client, set.id);
    } catch (error) {
      focusAfter.current = null;
      toast(failureToast(error, intl, t("cards.delete.failed"), null, `cards-delete-${set.id}`));
      throw error;
    }
    // Gone: nothing of it is read again, and the list says so (B §5).
    for (const key of [
      setKey(set.id),
      cardsKey(set.id, false),
      cardsKey(set.id, true),
      attemptsKey(set.id),
    ]) {
      queryClient.removeQueries({ queryKey: key });
    }
    if (focusAfterDelete === undefined) await navigate({ to: "/cards" });
    toast({ id: `cards-delete-${set.id}`, status: "success", title: t("cards.deleted") });
    void refreshCards(queryClient);
  };

  return (
    <>
      <Dropdown>
        <Tooltip label={intl.formatMessage({ id: "threadMenu.moreShort" })}>
          <DropdownTrigger
            ref={trigger}
            variant="ghost"
            size="sm"
            iconOnly
            label={t("cards.set.menu", { title: isolate(set.title) })}
          >
            <Ellipsis strokeWidth={2} />
          </DropdownTrigger>
        </Tooltip>
        <DropdownContent align="end" width="14rem">
          <DropdownItem icon={<Pencil strokeWidth={2} />} onClick={() => setRenaming(true)}>
            {t("cards.rename")}
          </DropdownItem>
          <DropdownItem icon={<FileDown strokeWidth={2} />} onClick={exportCsv}>
            {t("cards.export")}
          </DropdownItem>
          {filing.items}
          {groups.length > 0 ? (
            <DropdownItem icon={<Users strokeWidth={2} />} onClick={() => setSharing(true)}>
              {t("cards.share")}
            </DropdownItem>
          ) : null}
          <DropdownSeparator />
          <DropdownItem
            icon={<Trash2 strokeWidth={2} />}
            variant="destructive"
            onClick={() => setConfirming(true)}
          >
            {t("cards.delete")}
          </DropdownItem>
        </DropdownContent>
      </Dropdown>
      {filing.picker}
      {renaming ? (
        <RenameDialog set={set} onClose={() => setRenaming(false)} finalFocus={trigger} />
      ) : null}
      {sharing ? (
        <ShareSetDialog
          set={set}
          groups={groups}
          onClose={() => setSharing(false)}
          finalFocus={trigger}
        />
      ) : null}
      <ConfirmModal
        open={confirming}
        onOpenChange={setConfirming}
        title={t("cards.delete.title", { title: isolate(set.title) })}
        description={t("cards.delete.body", { count: set.card_count })}
        confirmLabel={t("cards.delete")}
        pendingLabel={t("cards.delete.pending")}
        onConfirm={remove}
        finalFocus={focusAfter}
      />
    </>
  );
}
