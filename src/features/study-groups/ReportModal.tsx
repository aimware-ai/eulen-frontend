import { type FormEvent, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import {
  Modal,
  ModalBody,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from "../../components/modal";
import { Textarea } from "../../components/textarea";
import { toast } from "../../components/toast/toast";
import { failureToast } from "../chat/failures";
import { useGroupActions } from "./useStudyGroups";
import "./groups.css";

/** The longest note the backend takes (`ReportRequest.note`, `MAX_NOTE_CHARACTERS`). */
const NOTE_MAX = 1000;

/**
 * Report a message to the group's owner (24-study-groups.md §4.6): an optional note, then Send report.
 * Reporting the same message twice files one report, and says so the same way.
 */
export function ReportModal({
  groupId,
  messageId,
  onClose,
}: {
  groupId: string;
  /** The message being reported; null while the modal is closed. */
  messageId: string | null;
  onClose: () => void;
}) {
  const intl = useIntl();
  const { report } = useGroupActions();
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const key = useRef<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (messageId === null || pending) return;
    setPending(true);
    key.current ??= crypto.randomUUID();
    const trimmed = note.trim();
    try {
      await report({
        groupId,
        messageId,
        note: trimmed === "" ? null : trimmed,
        key: key.current,
      });
      onClose();
      toast({
        id: "groups-report",
        status: "success",
        title: intl.formatMessage({ id: "groups.report.done" }),
      });
    } catch (error) {
      toast(failureToast(error, intl, intl.formatMessage({ id: "groups.report.failed" }), null));
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal
      open={messageId !== null}
      onOpenChange={(open) => {
        if (open) return;
        setNote("");
        key.current = null;
        onClose();
      }}
    >
      <ModalContent size="sm">
        <ModalHeader>
          <ModalTitle>{intl.formatMessage({ id: "groups.report.title" })}</ModalTitle>
          <ModalDescription>
            {intl.formatMessage({ id: "groups.report.description" })}
          </ModalDescription>
        </ModalHeader>
        <form className="eulen-groups-form" onSubmit={(event) => void submit(event)} noValidate>
          <ModalBody>
            <Textarea
              label={intl.formatMessage({ id: "groups.report.note" })}
              value={note}
              onValueChange={(value) => {
                setNote(value);
                key.current = null;
              }}
              maxLength={NOTE_MAX}
              rows={3}
              dir="auto"
            />
          </ModalBody>
          <ModalFooter>
            <Button
              type="submit"
              variant="primary"
              loading={pending}
              loadingLabel={intl.formatMessage({ id: "groups.report.pending" })}
            >
              {intl.formatMessage({ id: "groups.report.confirm" })}
            </Button>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
}
