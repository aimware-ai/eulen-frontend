import { type RefObject, useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import {
  Modal,
  ModalBody,
  ModalContent,
  ModalDescription,
  ModalHeader,
  ModalTitle,
} from "../../components/modal";
import { Placeholder } from "../../components/placeholder";
import { Switch } from "../../components/switch";
import { toast } from "../../components/toast/toast";
import { useOnline } from "../../lib/network/online";
import { failureToast } from "../chat/failures";
import type { StudyGroup } from "../study-groups/api";
import { useCardSetActions, useGroupsOfCardSet } from "../study-groups/useGroupCardSets";
import type { CardSet } from "./api";
import { useT } from "./words";

/**
 * Which groups a set is shared with (24-study-groups.md §4.8): a switch for each group the student may
 * post in. Turning one off is undone by turning it on again, so nothing is confirmed.
 */
export function ShareSetDialog({
  set,
  groups,
  onClose,
  finalFocus,
}: {
  set: CardSet;
  groups: readonly StudyGroup[];
  onClose: () => void;
  finalFocus: RefObject<HTMLElement | null>;
}) {
  const t = useT();
  const intl = useIntl();
  const online = useOnline();
  const shared = useGroupsOfCardSet(set.id);
  const { share, unshare } = useCardSetActions();
  const [pending, setPending] = useState<string | null>(null);
  const change = async (groupId: string, on: boolean) => {
    setPending(groupId);
    try {
      await (on ? share : unshare)({ groupId, setId: set.id });
    } catch (error) {
      toast(
        failureToast(error, intl, t(on ? "cards.share.failed" : "cards.group.stopFailed"), null),
      );
    } finally {
      setPending(null);
    }
  };
  return (
    <Modal open onOpenChange={(open) => (open ? undefined : onClose())}>
      <ModalContent size="sm" finalFocus={finalFocus}>
        <ModalHeader>
          <ModalTitle>{t("cards.share.title")}</ModalTitle>
          <ModalDescription>{t("cards.share.body")}</ModalDescription>
        </ModalHeader>
        <ModalBody>
          {shared.data === undefined ? (
            shared.isError ? (
              <div className="eulen-cards-more" role="alert">
                <span>{t("cards.share.unread")}</span>
                <Button variant="outline" size="sm" onClick={() => void shared.refetch()}>
                  {t("cards.tryAgain")}
                </Button>
              </div>
            ) : (
              <Placeholder variant="lines" count={2} />
            )
          ) : (
            <div className="eulen-cards-share">
              {groups.map((group) => (
                <Switch
                  key={group.id}
                  label={group.name}
                  checked={shared.data.includes(group.id)}
                  disabled={pending !== null || !online}
                  onCheckedChange={(on) => void change(group.id, on)}
                />
              ))}
            </div>
          )}
        </ModalBody>
      </ModalContent>
    </Modal>
  );
}
