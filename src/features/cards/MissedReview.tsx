import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { type FormEvent, useId, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import { Checkbox } from "../../components/checkbox";
import { Disclosure } from "../../components/disclosure";
import {
  Modal,
  ModalBody,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from "../../components/modal";
import { Spinner } from "../../components/spinner/Spinner";
import { Textarea } from "../../components/textarea";
import { toast } from "../../components/toast/toast";
import { useApiClient } from "../../lib/api";
import { isolate } from "../../lib/i18n/isolate";
import { cue } from "../../lib/sound/sound";
import {
  type ConversationReview,
  MAX_CARD_TEXT,
  reviewConversation,
  saveConversationMissed,
} from "./api";
import { CardsI18n } from "./CardsI18n";
import { CARD_REFUSED, type Refusal, refusalOf } from "./failures";
import { focusFirstInvalid } from "./invalid";
import { useKeys } from "./keys";
import { refreshCards } from "./queries";
import { RefusalNote } from "./RefusalNote";
import { useT } from "./words";
import "./cards.css";

interface MissedReviewProps {
  threadId: string;
  /** The conversation's newest message: what was found is kept until there is a newer one. */
  newest: string;
  onClose: () => void;
}

type Found = ConversationReview["missed"][number];

/** One mistake as the student leaves it: kept or not, its card's words theirs to change. */
interface Entry {
  found: Found;
  keep: boolean;
  prompt: string;
  answer: string;
  /** Whether its card is shown to be changed. */
  open: boolean;
}

const entriesOf = (review: ConversationReview | undefined): Entry[] =>
  (review?.missed ?? []).map((found) => ({
    found,
    keep: true,
    prompt: found.prompt,
    answer: found.answer,
    open: false,
  }));

/** Whether a new card has lost its question or its answer. */
const isBlank = ({ found, prompt, answer }: Entry) =>
  found.card_id === null && (prompt.trim() === "" || answer.trim() === "");

/**
 * What a conversation shows the student does not know yet (29-flashcards.md §4.10): the questions they
 * missed and the ideas they could not explain, found when they ask, checked and corrected by them, and
 * kept as cards answered wrong once. Nothing is saved that they did not leave ticked.
 */
function Review({ threadId, newest, onClose }: MissedReviewProps) {
  const t = useT();
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const formId = useId();
  const form = useRef<HTMLFormElement>(null);
  const keyFor = useKeys();
  // Finding them is charged: closing and opening again shows what was found, not a second reading.
  const kept = ["conversation-review", threadId, newest] as const;
  const [review, setReview] = useState(() => queryClient.getQueryData<ConversationReview>(kept));
  const [entries, setEntries] = useState(() => entriesOf(review));
  const [busy, setBusy] = useState<"reading" | "saving" | null>(null);
  const [failure, setFailure] = useState<{ of: "reading" | "saving"; refusal: Refusal } | null>(
    null,
  );
  const [checked, setChecked] = useState(false);

  const chosen = entries.filter((entry) => entry.keep);
  const change = (index: number, next: Partial<Entry>) =>
    setEntries((all) => all.map((entry, n) => (n === index ? { ...entry, ...next } : entry)));

  const read = () => {
    setFailure(null);
    setBusy("reading");
    reviewConversation(client, threadId)
      .then(
        (found) => {
          queryClient.setQueryData(kept, found);
          setReview(found);
          setEntries(entriesOf(found));
        },
        (error: unknown) => {
          cue("error");
          setFailure({ of: "reading", refusal: refusalOf(error, intl) });
        },
      )
      .finally(() => setBusy(null));
  };

  const save = (event: FormEvent) => {
    event.preventDefault();
    const through = review?.reviewed_through ?? null;
    if (busy !== null || through === null) return;
    setFailure(null);
    setChecked(true);
    if (chosen.length === 0) return;
    if (chosen.some(isBlank)) {
      setEntries((all) =>
        all.map((entry) => (entry.keep && isBlank(entry) ? { ...entry, open: true } : entry)),
      );
      requestAnimationFrame(() => focusFirstInvalid(form.current));
      return;
    }
    const body = {
      reviewed_through: through,
      missed: chosen.map(({ found, prompt, answer }) =>
        found.card_id === null
          ? { said: found.said, prompt: prompt.trim(), answer: answer.trim() }
          : { said: found.said, card_id: found.card_id },
      ),
    };
    setBusy("saving");
    saveConversationMissed(client, threadId, body, keyFor(body)).then(
      ({ card_set: set }) => {
        cue("success", { emphasis: "subtle" });
        queryClient.removeQueries({ queryKey: kept });
        void refreshCards(queryClient);
        toast({
          id: "cards-missed-saved",
          status: "success",
          title:
            set === null
              ? t("cards.missedReview.savedAgain", { count: chosen.length })
              : t("cards.missedReview.saved", { count: chosen.length, title: isolate(set.title) }),
          ...(set === null
            ? {}
            : {
                action: {
                  label: t("cards.make.open"),
                  onAction: () => void navigate({ to: "/cards/$setId", params: { setId: set.id } }),
                },
              }),
        });
        onClose();
      },
      (error: unknown) => {
        cue("error");
        setFailure({ of: "saving", refusal: refusalOf(error, intl, CARD_REFUSED) });
        setBusy(null);
      },
    );
  };

  const needed = (words: string, id: "cards.card.needQuestion" | "cards.card.needAnswer") =>
    checked && words.trim() === "" ? { error: t(id) } : {};

  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open && busy !== "saving") onClose();
      }}
    >
      <ModalContent>
        <ModalHeader>
          <ModalTitle>{t("cards.missedReview.title")}</ModalTitle>
          <ModalDescription>
            {t(entries.length === 0 ? "cards.missedReview.lead" : "cards.missedReview.check")}
          </ModalDescription>
        </ModalHeader>
        <ModalBody>
          <div className="eulen-cards-form" aria-live="polite">
            {busy === "reading" ? (
              <p className="eulen-cards-reading">
                <Spinner />
                {t("cards.missedReview.reading")}
              </p>
            ) : null}
            {review !== undefined && entries.length === 0 && busy === null ? (
              <p className="eulen-cards-muted">{t("cards.missedReview.none")}</p>
            ) : null}
            {review?.complete === false ? (
              <p className="eulen-cards-muted">{t("cards.missedReview.newestOnly")}</p>
            ) : null}
          </div>
          {entries.length === 0 ? null : (
            <form ref={form} id={formId} className="eulen-cards-form" onSubmit={save} noValidate>
              <ul className="eulen-cards-missed">
                {entries.map(({ found, keep, prompt, answer, open }, index) => (
                  <li key={`${found.kind}-${found.prompt}`}>
                    <Checkbox
                      checked={keep}
                      onCheckedChange={(next) => change(index, { keep: next })}
                      label={<span dir="auto">{prompt.trim() === "" ? found.prompt : prompt}</span>}
                      description={
                        <span dir="auto">
                          {t("cards.missedReview.said", { said: isolate(found.said) })}
                        </span>
                      }
                    />
                    {found.times_missed === 0 ? null : (
                      <p className="eulen-cards-muted">
                        {t("cards.missedReview.before", { count: found.times_missed })}
                      </p>
                    )}
                    {found.card_id === null ? (
                      <Disclosure
                        label={t("cards.missedReview.card")}
                        open={open}
                        onOpenChange={(next) => change(index, { open: next })}
                      >
                        <div className="eulen-cards-form">
                          <Textarea
                            label={t("cards.write.question")}
                            value={prompt}
                            onValueChange={(next) => change(index, { prompt: next })}
                            maxLength={MAX_CARD_TEXT}
                            rows={2}
                            autoResize
                            dir="auto"
                            {...(keep ? needed(prompt, "cards.card.needQuestion") : {})}
                          />
                          <Textarea
                            label={t("cards.write.answer")}
                            value={answer}
                            onValueChange={(next) => change(index, { answer: next })}
                            maxLength={MAX_CARD_TEXT}
                            rows={2}
                            autoResize
                            dir="auto"
                            {...(keep ? needed(answer, "cards.card.needAnswer") : {})}
                          />
                        </div>
                      </Disclosure>
                    ) : (
                      <p className="eulen-cards-muted">{t("cards.missedReview.have")}</p>
                    )}
                  </li>
                ))}
              </ul>
              {checked && chosen.length === 0 ? (
                <p className="eulen-cards-error" role="alert">
                  {t("cards.missedReview.choose")}
                </p>
              ) : null}
            </form>
          )}
          {failure === null ? null : (
            <RefusalNote
              title={t(
                failure.of === "reading"
                  ? "cards.missedReview.readFailed"
                  : "cards.missedReview.saveFailed",
              )}
              refusal={failure.refusal}
            />
          )}
        </ModalBody>
        <ModalFooter>
          <Button variant="ghost" onClick={onClose} disabled={busy === "saving"}>
            {intl.formatMessage({
              id: review !== undefined && entries.length === 0 ? "modal.close" : "modal.cancel",
            })}
          </Button>
          {review === undefined ? (
            <Button
              variant="primary"
              loading={busy === "reading"}
              loadingLabel={t("cards.missedReview.finding")}
              onClick={read}
            >
              {t("cards.missedReview.find")}
            </Button>
          ) : entries.length === 0 ? null : (
            <Button
              type="submit"
              form={formId}
              variant="primary"
              loading={busy === "saving"}
              loadingLabel={t("cards.write.saving")}
            >
              {chosen.length === 0
                ? t("cards.missedReview.saveNone")
                : t("cards.missedReview.save", { count: chosen.length })}
            </Button>
          )}
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

export default function MissedReview(props: MissedReviewProps) {
  return (
    <CardsI18n>
      <Review {...props} />
    </CardsI18n>
  );
}
