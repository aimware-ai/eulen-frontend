import { useQueryClient } from "@tanstack/react-query";
import { type FormEvent, type RefObject, useId, useRef, useState } from "react";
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
import { cue } from "../../lib/sound/sound";
import { addCard, type Card, editCard, MAX_CARD_TEXT } from "./api";
import { CARD_REFUSED, type Refusal, refusalOf } from "./failures";
import { useKeys } from "./keys";
import { refreshCards } from "./queries";
import { RefusalNote } from "./RefusalNote";
import { useT } from "./words";
import "./cards.css";

interface Problems {
  prompt?: string;
  answer?: string;
  choices?: ReadonlyMap<number, string>;
}

/** A choice as an answer is compared: case, spacing and the punctuation around it aside (the backend's rule). */
function alike(choice: string): string {
  return choice
    .replace(/\s+/g, " ")
    .toLowerCase()
    .replace(/^[ .,;:!?،؛؟]+|[ .,;:!?،؛؟]+$/g, "");
}

/**
 * Writing one card into a set, or changing what one says (29-flashcards.md §4.2): its question, its
 * answer and why. A multiple-choice card's answer is one of its choices, so it is chosen, never typed
 * twice. Its schedule and past answers stay as they are.
 */
export function CardDialog({
  setId,
  card,
  onClose,
  finalFocus,
}: {
  setId: string;
  /** The card to change; null writes a new flashcard at the set's end. */
  card: Card | null;
  onClose: () => void;
  finalFocus: RefObject<HTMLElement | null>;
}) {
  const t = useT();
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const formId = useId();
  const form = useRef<HTMLFormElement>(null);
  const keyFor = useKeys();
  const [prompt, setPrompt] = useState(card?.prompt ?? "");
  const [answer, setAnswer] = useState(card?.answer ?? "");
  const [why, setWhy] = useState(card?.explanation ?? "");
  const [choices, setChoices] = useState<readonly string[] | null>(
    card?.kind === "multiple_choice" ? (card.choices ?? []) : null,
  );
  const [right, setRight] = useState(() =>
    Math.max(0, (card?.choices ?? []).indexOf(card?.answer ?? "")),
  );
  const [problems, setProblems] = useState<Problems>({});
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<Refusal | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setFailure(null);
    const options = choices?.map((choice) => choice.trim()) ?? null;
    const words = {
      prompt: prompt.trim(),
      answer: options === null ? answer.trim() : (options[right] ?? ""),
      ...(why.trim() === "" ? {} : { explanation: why.trim() }),
    };
    const wrong = new Map<number, string>();
    options?.forEach((option, index) => {
      if (option === "") wrong.set(index, t("cards.card.needChoice"));
      else if (options.findIndex((each) => alike(each) === alike(option)) !== index)
        wrong.set(index, t("cards.card.sameChoice"));
    });
    const found: Problems = {
      ...(words.prompt === "" ? { prompt: t("cards.card.needQuestion") } : {}),
      ...(options === null && words.answer === "" ? { answer: t("cards.card.needAnswer") } : {}),
      ...(wrong.size === 0 ? {} : { choices: wrong }),
    };
    setProblems(found);
    if (Object.keys(found).length > 0) {
      // Focus goes to the first field that needs the student, after the errors are drawn.
      requestAnimationFrame(() =>
        form.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus(),
      );
      return;
    }
    setSaving(true);
    const saved =
      card === null
        ? addCard(client, setId, { kind: "flashcard", ...words }, keyFor(words))
        : editCard(client, setId, card.id, {
            ...words,
            ...(options === null ? {} : { choices: options }),
          });
    saved.then(
      () => {
        cue("success", { emphasis: "subtle" });
        toast({ id: "cards-card-saved", status: "success", title: t("cards.card.saved") });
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
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
    >
      <ModalContent finalFocus={finalFocus}>
        <ModalHeader>
          <ModalTitle>{t(card === null ? "cards.card.add" : "cards.card.edit")}</ModalTitle>
        </ModalHeader>
        <ModalBody>
          <form ref={form} id={formId} className="eulen-cards-form" onSubmit={submit} noValidate>
            <Textarea
              label={t("cards.write.question")}
              value={prompt}
              onValueChange={setPrompt}
              maxLength={MAX_CARD_TEXT}
              rows={2}
              autoResize
              {...(problems.prompt === undefined ? {} : { error: problems.prompt })}
            />
            {choices === null ? (
              <Textarea
                label={t("cards.write.answer")}
                value={answer}
                onValueChange={setAnswer}
                maxLength={MAX_CARD_TEXT}
                rows={2}
                autoResize
                {...(problems.answer === undefined ? {} : { error: problems.answer })}
              />
            ) : (
              <>
                {choices.map((choice, index) => {
                  const problem = problems.choices?.get(index);
                  return (
                    <Textarea
                      // The card's choices keep their number and places while it is edited.
                      // oxlint-disable-next-line react/no-array-index-key
                      key={index}
                      label={t("cards.card.choice", { n: index + 1 })}
                      value={choice}
                      onValueChange={(value) =>
                        setChoices(choices.map((each, at) => (at === index ? value : each)))
                      }
                      maxLength={MAX_CARD_TEXT}
                      rows={1}
                      autoResize
                      {...(problem === undefined ? {} : { error: problem })}
                    />
                  );
                })}
                <Select
                  label={t("cards.card.rightChoice")}
                  value={String(right)}
                  onValueChange={(value) => setRight(Number(value ?? 0))}
                  options={choices.map((_, index) => ({
                    value: String(index),
                    label: t("cards.card.choice", { n: index + 1 }),
                  }))}
                />
              </>
            )}
            <Textarea
              label={t("cards.card.why")}
              value={why}
              onValueChange={setWhy}
              maxLength={MAX_CARD_TEXT}
              rows={2}
              autoResize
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
            loadingLabel={t("cards.write.saving")}
          >
            {t("cards.card.save")}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
