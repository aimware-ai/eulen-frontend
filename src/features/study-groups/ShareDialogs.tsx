import { type FormEvent, useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import {
  ConfirmModal,
  Modal,
  ModalBody,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from "../../components/modal";
import { Radio, RadioGroup } from "../../components/radio";
import { toast } from "../../components/toast/toast";
import { ApiError } from "../../lib/api";
import { isolate } from "../../lib/i18n/isolate";
import { failureToast } from "../chat/failures";
import type { StudyGroup } from "./api";
import { useGroupActions } from "./useStudyGroups";
import { refusalWords } from "./words";
import "./groups.css";

/**
 * Share with a group (24-study-groups.md §4.6): the groups where the student may post, one chosen, then
 * Share. Opened from the thread's menu, so it is controlled.
 */
export function ShareModal({
  open,
  onOpenChange,
  threadId,
  groups,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  threadId: string;
  groups: StudyGroup[];
}) {
  const intl = useIntl();
  const { share } = useGroupActions();
  // Sharing is posting to the group: an owner or a member who can write (§16.5.1).
  const eligible = groups.filter((group) => group.role !== "reader");
  const [chosen, setChosen] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const groupId = chosen ?? eligible[0]?.id ?? null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const group = eligible.find((each) => each.id === groupId);
    if (group === undefined || pending) return;
    setPending(true);
    setSaid(null);
    try {
      await share({ groupId: group.id, threadId });
      onOpenChange(false);
      toast({
        id: "groups-share",
        status: "success",
        title: intl.formatMessage({ id: "groups.share.done" }, { group: isolate(group.name) }),
      });
    } catch (error) {
      if (error instanceof ApiError && error.status === 422) {
        setSaid(refusalWords(error, intl.formatMessage({ id: "groups.share.failed" })));
      } else {
        toast(failureToast(error, intl, intl.formatMessage({ id: "groups.share.failed" }), null));
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (next) {
          setChosen(null);
          setSaid(null);
        }
      }}
    >
      <ModalContent size="sm">
        <ModalHeader>
          <ModalTitle>{intl.formatMessage({ id: "groups.share.title" })}</ModalTitle>
          <ModalDescription>
            {intl.formatMessage({
              id: eligible.length === 0 ? "groups.share.none" : "groups.share.description",
            })}
          </ModalDescription>
        </ModalHeader>
        {eligible.length === 0 ? null : (
          <form className="eulen-groups-form" onSubmit={(event) => void submit(event)} noValidate>
            <ModalBody>
              <RadioGroup
                legend={intl.formatMessage({ id: "groups.share.group" })}
                value={groupId}
                onValueChange={(value) => {
                  if (typeof value === "string") setChosen(value);
                }}
              >
                {eligible.map((group) => (
                  <Radio key={group.id} value={group.id} label={group.name} />
                ))}
              </RadioGroup>
              {said === null ? null : (
                <p className="eulen-groups-note" role="alert">
                  {said}
                </p>
              )}
            </ModalBody>
            <ModalFooter>
              <Button
                type="submit"
                variant="primary"
                loading={pending}
                loadingLabel={intl.formatMessage({ id: "groups.share.pending" })}
              >
                {intl.formatMessage({ id: "groups.share.confirm" })}
              </Button>
            </ModalFooter>
          </form>
        )}
      </ModalContent>
    </Modal>
  );
}

/** Stop sharing, confirmed (G5): its creator's call, or the group's owner's. */
export function UnshareModal({
  open,
  onOpenChange,
  threadId,
  group,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  threadId: string;
  group: StudyGroup;
}) {
  const intl = useIntl();
  const { unshare } = useGroupActions();
  return (
    <ConfirmModal
      open={open}
      onOpenChange={onOpenChange}
      title={intl.formatMessage({ id: "groups.unshare.title" }, { group: isolate(group.name) })}
      description={intl.formatMessage({ id: "groups.unshare.description" })}
      confirmLabel={intl.formatMessage({ id: "threadMenu.unshare" })}
      pendingLabel={intl.formatMessage({ id: "groups.unshare.pending" })}
      onConfirm={() =>
        unshare({ groupId: group.id, threadId }).then(
          () =>
            toast({
              id: "groups-share",
              status: "success",
              title: intl.formatMessage({ id: "groups.unshare.done" }),
            }),
          (error: unknown) => {
            toast(
              failureToast(error, intl, intl.formatMessage({ id: "groups.unshare.failed" }), null),
            );
            throw error;
          },
        )
      }
    />
  );
}
