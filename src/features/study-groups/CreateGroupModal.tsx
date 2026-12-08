import { useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { type FormEvent, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import { Input } from "../../components/input";
import {
  Modal,
  ModalBody,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  ModalTrigger,
} from "../../components/modal";
import { toast } from "../../components/toast/toast";
import { ApiError } from "../../lib/api";
import { failureToast } from "../chat/failures";
import { useGroupActions } from "./useStudyGroups";
import { refusal, refusalWords } from "./words";
import "./groups.css";

/** The longest name the backend takes (`StudyGroupRequest.name`). */
export const GROUP_NAME_MAX = 200;

/** New group (24-study-groups.md §4.2): a name, then the group's page. */
export function CreateGroupModal() {
  const intl = useIntl();
  const navigate = useNavigate();
  const { create } = useGroupActions();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [pending, setPending] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const key = useRef<string | null>(null);

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) {
      setName("");
      setSaid(null);
      key.current = null;
    }
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed === "" || pending) {
      if (trimmed === "") setSaid(intl.formatMessage({ id: "groups.create.nameNeeded" }));
      return;
    }
    setPending(true);
    setSaid(null);
    // One submission however often it is retried, until its name changes.
    key.current ??= crypto.randomUUID();
    try {
      const group = await create({ name: trimmed, key: key.current });
      setOpen(false);
      void navigate({ to: "/groups/$groupId", params: { groupId: group.id } });
    } catch (error) {
      if (refusal(error, "study_group_limit") || refusal(error, "not_entitled")) {
        setSaid(refusalWords(error, intl.formatMessage({ id: "groups.create.limit" })));
      } else if (error instanceof ApiError && error.status === 422) {
        setSaid(refusalWords(error, intl.formatMessage({ id: "groups.create.nameNeeded" })));
      } else {
        toast(failureToast(error, intl, intl.formatMessage({ id: "groups.create.failed" }), null));
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalTrigger variant="primary" leadingIcon={<Plus strokeWidth={2} />}>
        {intl.formatMessage({ id: "groups.create" })}
      </ModalTrigger>
      <ModalContent size="sm">
        <ModalHeader>
          <ModalTitle>{intl.formatMessage({ id: "groups.create.title" })}</ModalTitle>
          <ModalDescription>
            {intl.formatMessage({ id: "groups.create.description" })}
          </ModalDescription>
        </ModalHeader>
        <form className="eulen-groups-form" onSubmit={(event) => void submit(event)} noValidate>
          <ModalBody>
            <Input
              label={intl.formatMessage({ id: "groups.create.name" })}
              value={name}
              onValueChange={(value) => {
                setName(value);
                key.current = null;
              }}
              maxLength={GROUP_NAME_MAX}
              dir="auto"
              autoComplete="off"
              {...(said === null ? {} : { error: said })}
            />
          </ModalBody>
          <ModalFooter>
            <Button
              type="submit"
              variant="primary"
              loading={pending}
              loadingLabel={intl.formatMessage({ id: "groups.create.pending" })}
            >
              {intl.formatMessage({ id: "groups.create.confirm" })}
            </Button>
          </ModalFooter>
        </form>
      </ModalContent>
    </Modal>
  );
}
