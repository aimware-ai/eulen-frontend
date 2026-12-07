import { UserPlus } from "lucide-react";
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
import { Radio, RadioGroup } from "../../components/radio";
import { toast } from "../../components/toast/toast";
import { failureToast } from "../chat/failures";
import type { Invite, InviteRole } from "./api";
import { inviteLink } from "./invite";
import { useGroupActions } from "./useStudyGroups";
import { refusal, refusalWords } from "./words";

const EXPIRY = { dateStyle: "medium", timeStyle: "short" } as const;

/**
 * Invite (24-study-groups.md §4.4): the role, then the link, shown this once (G4): the backend keeps only
 * its hash, so closing the modal is the last time it can be copied.
 */
export function InviteModal({ groupId, disabled }: { groupId: string; disabled: boolean }) {
  const intl = useIntl();
  const { invite } = useGroupActions();
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState<InviteRole>("contributor");
  const [made, setMade] = useState<Invite | null>(null);
  const [pending, setPending] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const [copied, setCopied] = useState<"copied" | "select" | null>(null);
  const linkField = useRef<HTMLInputElement>(null);

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) {
      setRole("contributor");
      setMade(null);
      setSaid(null);
      setCopied(null);
    }
  };

  async function create(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setSaid(null);
    try {
      const answer = await invite({ groupId, role, key: crypto.randomUUID() });
      setMade(answer);
      requestAnimationFrame(() => linkField.current?.select());
    } catch (error) {
      if (refusal(error, "study_group_full") || refusal(error, "not_entitled")) {
        setSaid(refusalWords(error, intl.formatMessage({ id: "groups.invite.full" })));
      } else {
        toast(failureToast(error, intl, intl.formatMessage({ id: "groups.invite.failed" }), null));
      }
    } finally {
      setPending(false);
    }
  }

  async function copy(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopied("copied");
    } catch {
      // The browser would not write to the clipboard: the link is selected for the student to copy.
      linkField.current?.select();
      setCopied("select");
    }
  }

  const link = made === null ? null : inviteLink(made.token);

  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalTrigger
        variant="outline"
        size="sm"
        leadingIcon={<UserPlus strokeWidth={2} />}
        disabled={disabled}
      >
        {intl.formatMessage({ id: "groups.invite" })}
      </ModalTrigger>
      <ModalContent size="sm">
        <ModalHeader>
          <ModalTitle>{intl.formatMessage({ id: "groups.invite.title" })}</ModalTitle>
          <ModalDescription>
            {intl.formatMessage({
              id: made === null ? "groups.invite.description" : "groups.invite.made",
            })}
          </ModalDescription>
        </ModalHeader>
        {made === null || link === null ? (
          <form className="eulen-groups-form" onSubmit={(event) => void create(event)} noValidate>
            <ModalBody>
              <RadioGroup
                legend={intl.formatMessage({ id: "groups.invite.role" })}
                value={role}
                onValueChange={(value) => {
                  if (value === "contributor" || value === "reader") setRole(value);
                }}
              >
                <Radio
                  value="contributor"
                  label={intl.formatMessage({ id: "groups.role.contributor" })}
                  description={intl.formatMessage({ id: "groups.role.contributor.description" })}
                />
                <Radio
                  value="reader"
                  label={intl.formatMessage({ id: "groups.role.reader" })}
                  description={intl.formatMessage({ id: "groups.role.reader.description" })}
                />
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
                loadingLabel={intl.formatMessage({ id: "groups.invite.pending" })}
              >
                {intl.formatMessage({ id: "groups.invite.create" })}
              </Button>
            </ModalFooter>
          </form>
        ) : (
          <>
            <ModalBody className="eulen-groups-stack">
              <Input
                ref={linkField}
                label={intl.formatMessage({ id: "groups.invite.link" })}
                value={link}
                readOnly
                dir="ltr"
                description={intl.formatMessage(
                  { id: "groups.invite.once" },
                  { date: intl.formatDate(new Date(made.expires_at), EXPIRY) },
                )}
                onFocus={(event) => event.currentTarget.select()}
              />
              <output className="eulen-groups-note">
                {copied === null
                  ? null
                  : intl.formatMessage({
                      id: copied === "copied" ? "groups.invite.copied" : "groups.invite.select",
                    })}
              </output>
            </ModalBody>
            <ModalFooter>
              <Button variant="primary" onClick={() => void copy(link)}>
                {intl.formatMessage({ id: "groups.invite.copy" })}
              </Button>
            </ModalFooter>
          </>
        )}
      </ModalContent>
    </Modal>
  );
}
