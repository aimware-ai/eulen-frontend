import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type FormEvent, useId, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import {
  Modal,
  ModalBody,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from "../../components/modal";
import { Select } from "../../components/select";
import { Textarea } from "../../components/textarea";
import { toast } from "../../components/toast/toast";
import { useApiClient } from "../../lib/api";
import { isolate } from "../../lib/i18n/isolate";
import { cue } from "../../lib/sound/sound";
import {
  addCard,
  type CardSet,
  createSet,
  MAX_CARD_TEXT,
  MAX_TITLE,
  MAX_WRITTEN_CARDS,
  type WrittenCard,
} from "./api";
import { CardsI18n } from "./CardsI18n";
import { CARD_REFUSED, type Refusal, refusalOf } from "./failures";
import { useKeys } from "./keys";
import { flatten, refreshCards, useSets } from "./queries";
import { RefusalNote } from "./RefusalNote";
import { useT } from "./words";
import "./cards.css";

interface PassageCardProps {
  file: { kind: "library" | "attachment"; id: string; title: string };
  passage: { text: string; page: number };
  onClose: () => void;
  /** Where focus goes afterwards: what opened this may be gone with the selection. */
  returnFocus?: () => HTMLElement | null;
}

/** The choice that starts a set, beside the sets a card can go into (their ids are UUIDs). */
const NEW_SET = "new";

/**
 * A flashcard from words selected in a file (35-reader.md §5.4): the passage is the answer, and the
 * student writes the question, since writing it is the part that helps them remember. The card keeps the
 * passage and its page as its source. It goes into a set already made from this file where there is one,
 * else a new set titled after the file.
 */
function PassageForm({ file, passage, onClose, returnFocus }: PassageCardProps) {
  const t = useT();
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const formId = useId();
  const question = useRef<HTMLTextAreaElement>(null);
  const keyFor = useKeys();
  const kind = file.kind === "library" ? "library_item" : "attachment";
  const sets = useSets();
  const [prompt, setPrompt] = useState("");
  // As much of the passage as a card holds: its first words are still the file's own.
  const [quote] = useState(() => Array.from(passage.text).slice(0, MAX_CARD_TEXT).join(""));
  const [answer, setAnswer] = useState(quote);
  const [chosen, setChosen] = useState<string | null>(null);
  const [problems, setProblems] = useState<{ prompt?: string; answer?: string }>({});
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<Refusal | null>(null);

  const title = file.title.trim().slice(0, MAX_TITLE) || t("cards.make.source.untitled");
  const open = flatten(sets.data).filter(
    (set) => set.kind === "flashcards" && set.card_count < MAX_WRITTEN_CARDS,
  );
  const fromFile =
    open.find((set) => set.source?.id === file.id) ?? open.find((set) => set.title === title);
  const target = chosen ?? fromFile?.id ?? NEW_SET;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setFailure(null);
    const found = {
      ...(prompt.trim() === "" ? { prompt: t("cards.card.needQuestion") } : {}),
      ...(answer.trim() === "" ? { answer: t("cards.card.needAnswer") } : {}),
    };
    setProblems(found);
    if (Object.keys(found).length > 0) {
      requestAnimationFrame(() =>
        question.current?.form?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus(),
      );
      return;
    }
    // Kept from here on: a first save that did go through would otherwise move a retry to its new set.
    setChosen(target);
    const card: WrittenCard = {
      kind: "flashcard",
      prompt: prompt.trim(),
      answer: answer.trim(),
      passage: { kind, id: file.id, page: passage.page, text: quote },
    };
    const key = keyFor({ target, card });
    const into = open.find((set) => set.id === target);
    setSaving(true);
    const saved: Promise<Pick<CardSet, "id" | "title">> =
      into === undefined
        ? createSet(client, { title, kind: "flashcards", cards: [card] }, key)
        : addCard(client, into.id, card, key).then(() => into);
    saved.then(
      (set) => {
        cue("success", { emphasis: "subtle" });
        toast({
          id: "cards-card-saved",
          status: "success",
          title: t("cards.card.added", { title: isolate(set.title) }),
          action: {
            label: t("cards.make.open"),
            onAction: () => void navigate({ to: "/cards/$setId", params: { setId: set.id } }),
          },
        });
        void refreshCards(queryClient);
        onClose();
      },
      (error: unknown) => {
        cue("error");
        setFailure(refusalOf(error, intl, CARD_REFUSED));
        setSaving(false);
      },
    );
  };

  return (
    <Modal
      open
      onOpenChange={(next) => {
        if (!next && !saving) onClose();
      }}
    >
      <ModalContent
        initialFocus={question}
        {...(returnFocus === undefined ? {} : { finalFocus: returnFocus })}
      >
        <ModalHeader>
          <ModalTitle>{t("cards.passage.title")}</ModalTitle>
        </ModalHeader>
        <ModalBody>
          <form id={formId} className="eulen-cards-form" onSubmit={submit} noValidate>
            <Textarea
              ref={question}
              label={t("cards.write.question")}
              value={prompt}
              onValueChange={setPrompt}
              maxLength={MAX_CARD_TEXT}
              rows={2}
              autoResize
              {...(problems.prompt === undefined ? {} : { error: problems.prompt })}
            />
            <Textarea
              label={t("cards.write.answer")}
              description={t("cards.passage.answer.help")}
              value={answer}
              onValueChange={setAnswer}
              maxLength={MAX_CARD_TEXT}
              rows={3}
              autoResize
              {...(problems.answer === undefined ? {} : { error: problems.answer })}
            />
            <Select
              label={t("cards.passage.set")}
              value={target}
              onValueChange={setChosen}
              options={[
                { value: NEW_SET, label: t("cards.passage.newSet"), description: title },
                ...open.map((set) => ({ value: set.id, label: set.title })),
              ]}
              fullWidth
              {...(sets.isError ? { description: t("cards.passage.setsFailed") } : {})}
            />
            {failure === null ? null : (
              <RefusalNote title={t("cards.card.saveFailed")} refusal={failure} />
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
            // Until the sets are read, where the card would go is not known.
            disabled={sets.isPending}
            loadingLabel={t("cards.write.saving")}
          >
            {t("cards.card.save")}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

export default function PassageCard(props: PassageCardProps) {
  return (
    <CardsI18n>
      <PassageForm {...props} />
    </CardsI18n>
  );
}
