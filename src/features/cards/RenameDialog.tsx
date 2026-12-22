import { useQueryClient } from "@tanstack/react-query";
import { type FormEvent, type RefObject, useId, useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import { Input } from "../../components/input";
import {
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from "../../components/modal";
import { useApiClient } from "../../lib/api";
import { cue } from "../../lib/sound/sound";
import { type CardSet, MAX_TITLE, renameSet } from "./api";
import { type Refusal, refusalOf } from "./failures";
import { refreshCards, setKey } from "./queries";
import { RefusalNote } from "./RefusalNote";
import { useT } from "./words";
import "./cards.css";

/** A set's title, changed (29-flashcards.md §4.2). */
export function RenameDialog({
  set,
  onClose,
  finalFocus,
}: {
  set: CardSet;
  onClose: () => void;
  finalFocus: RefObject<HTMLElement | null>;
}) {
  const t = useT();
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const formId = useId();
  const [title, setTitle] = useState(set.title);
  const [empty, setEmpty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<Refusal | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    const words = title.trim();
    setEmpty(words === "");
    if (words === "") return;
    if (words === set.title) {
      onClose();
      return;
    }
    setFailure(null);
    setSaving(true);
    renameSet(client, set.id, words).then(
      (renamed) => {
        cue("success", { emphasis: "subtle" });
        queryClient.setQueryData(setKey(set.id), renamed);
        void refreshCards(queryClient);
        onClose();
      },
      (error: unknown) => {
        cue("error");
        setFailure(refusalOf(error, intl));
        setSaving(false);
      },
    );
  };

  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
    >
      <ModalContent size="sm" finalFocus={finalFocus}>
        <ModalHeader>
          <ModalTitle>{t("cards.rename.title")}</ModalTitle>
        </ModalHeader>
        <ModalBody>
          <form id={formId} className="eulen-cards-form" onSubmit={submit} noValidate>
            <Input
              label={t("cards.write.title")}
              value={title}
              onValueChange={setTitle}
              maxLength={MAX_TITLE}
              dir="auto"
              {...(empty ? { error: t("cards.write.needTitle") } : {})}
            />
            {failure === null ? null : (
              <RefusalNote title={t("cards.rename.failed")} refusal={failure} />
            )}
          </form>
        </ModalBody>
        <ModalFooter>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            {intl.formatMessage({ id: "modal.cancel" })}
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="primary"
            loading={saving}
            loadingLabel={t("cards.write.saving")}
          >
            {t("cards.rename.save")}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
