import { useQueryClient } from "@tanstack/react-query";
import { FileText, LocateFixed, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Badge, type BadgeVariant } from "../../components/badge";
import { Button, IconButton } from "../../components/button";
import { Disclosure } from "../../components/disclosure";
import { Placeholder } from "../../components/placeholder";
import { Select } from "../../components/select";
import { Spinner } from "../../components/spinner/Spinner";
import { Textarea } from "../../components/textarea";
import { toast } from "../../components/toast/toast";
import { Tooltip } from "../../components/tooltip";
import { useApiClient } from "../../lib/api";
import { isolate } from "../../lib/i18n/isolate";
import {
  type Criterion,
  type Feedback,
  type FeedbackAsk,
  type FeedbackLevel,
  giveFeedback,
  type WriterDocument,
} from "./api";
import { type FeedbackForm, useAsking } from "./asking";
import { type AskFailure, AskFailureMessage } from "./failures";
import { type LibraryChoice, LibraryPicker } from "./LibraryPicker";
import { feedbackKey, useFeedback } from "./queries";
import { quoteWords } from "./quotes";
import { useT } from "./words";

/** The longest instructions one reading takes (eulen-backend `feedback.MAX_INSTRUCTIONS_CHARACTERS`). */
const MAX_INSTRUCTIONS = 10_000;

const LEVELS = {
  beginning: ["writer.feedback.level.beginning", "neutral"],
  developing: ["writer.feedback.level.developing", "warning"],
  good: ["writer.feedback.level.good", "info"],
  strong: ["writer.feedback.level.strong", "success"],
} as const satisfies Record<FeedbackLevel, readonly [string, BadgeVariant]>;

/** The heading of one document's panel: by the time its feedback arrives, another's may be open. */
const titleId = (documentId: string) => `eulen-writer-feedback-${documentId}`;

/**
 * Takes a student who waits in the panel to the start of what arrived; false for one who is elsewhere.
 * The form goes, with whatever in it had focus, so this is done at once: a frame later, they may have
 * asked for a quote to be shown.
 */
function startReading(documentId: string): boolean {
  const title = document.getElementById(titleId(documentId));
  const active = document.activeElement;
  const waiting =
    active === null ||
    active === document.body ||
    title?.closest("section")?.contains(active) === true;
  if (title === null || !waiting) return false;
  title.focus();
  return true;
}

/**
 * Asking for feedback. The document is saved first, and stays open to be written in: the answer says
 * which version it read. Whoever is not in the panel when it arrives is told that it has,
 * and whoever closed the panel, that it did not.
 */
export function useAskingFeedback(
  { id: documentId, title }: Pick<WriterDocument, "id" | "title">,
  flush: () => Promise<boolean>,
) {
  const t = useT();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const { busy, waiting, failure, form, run, clear, hasFailed } = useAsking("feedback", documentId);

  const ask = async (
    instructions: string,
    rubric: LibraryChoice | null,
  ): Promise<string | null> => {
    const trimmed = instructions.trim();
    const wanted: FeedbackAsk = {
      instructions: trimmed === "" ? null : trimmed,
      rubric_item_id: rubric?.id ?? null,
    };
    const known = queryClient.getQueryData<Feedback[]>(feedbackKey(documentId));
    const given = await run({
      form: { instructions, rubric, newest: known?.[0]?.id ?? null },
      flush,
      asked: () => JSON.stringify(wanted),
      send: (key) => giveFeedback(client, documentId, wanted, key),
    });
    if (given === null) {
      // It may have been finished all the same.
      void queryClient.invalidateQueries({ queryKey: feedbackKey(documentId) });
      // The panel says why, where it is open.
      if (hasFailed() && document.getElementById(titleId(documentId)) === null) {
        toast({
          status: "failure",
          title: t("writer.feedback.missed", { title: isolate(title) }),
          description: t("writer.feedback.missed.next"),
          id: `writer-feedback-${documentId}`,
        });
      }
      return null;
    }
    queryClient.setQueryData<Feedback[]>(feedbackKey(documentId), (before = []) => [
      given,
      ...before.filter((each) => each.id !== given.id),
    ]);
    if (!startReading(documentId)) {
      toast({
        status: "success",
        title: t("writer.feedback.ready", { title: isolate(title) }),
        id: `writer-feedback-${documentId}`,
      });
    }
    return given.id;
  };
  return { busy, waiting, failure, form, ask, clear };
}

/** What the feedback should go by: the work's instructions and its rubric, both optional. */
function AskForm({
  last,
  form,
  busy,
  waiting,
  failure,
  onAsk,
  onBack,
}: {
  /** The latest feedback, whose instructions and rubric are offered again; null before the first. */
  last: Feedback | null;
  /** What is being asked for, or was last asked for without an answer: offered first. */
  form: FeedbackForm | null;
  busy: boolean;
  waiting: boolean;
  failure: AskFailure | null;
  onAsk: (instructions: string, rubric: LibraryChoice | null) => void;
  onBack: (() => void) | null;
}) {
  const t = useT();
  const [instructions, setInstructions] = useState(form?.instructions ?? last?.instructions ?? "");
  const [rubric, setRubric] = useState<LibraryChoice | null>(
    form !== null
      ? form.rubric
      : last?.rubric_item_id == null
        ? null
        : { id: last.rubric_item_id, title: last.rubric_title ?? "" },
  );
  const [choosing, setChoosing] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => field.current?.focus(), []);
  return (
    <form
      className="eulen-writer-ask"
      onSubmit={(event) => {
        event.preventDefault();
        onAsk(instructions, rubric);
      }}
    >
      <p className="eulen-writer-muted">
        {t(last === null ? "writer.feedback.intro" : "writer.feedback.compareHint")}
      </p>
      <Textarea
        label={t("writer.feedback.instructions")}
        description={t("writer.feedback.instructions.help")}
        value={instructions}
        onValueChange={setInstructions}
        maxLength={MAX_INSTRUCTIONS}
        rows={3}
        autoResize
        maxRows={10}
        readOnly={busy}
        dir="auto"
        ref={field}
      />
      <fieldset className="eulen-writer-rubric">
        <legend className="eulen-writer-label">{t("writer.feedback.rubric")}</legend>
        {rubric === null ? (
          <Button
            variant="outline"
            size="sm"
            aria-expanded={choosing}
            disabled={busy}
            leadingIcon={<FileText strokeWidth={2} />}
            onClick={() => setChoosing(!choosing)}
          >
            {t("writer.feedback.rubric.choose")}
          </Button>
        ) : (
          <span className="eulen-writer-chosen">
            <FileText strokeWidth={2} aria-hidden="true" />
            <bdi>{rubric.title}</bdi>
            <IconButton
              label={t("writer.feedback.rubric.remove")}
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => setRubric(null)}
            >
              <X strokeWidth={2} />
            </IconButton>
          </span>
        )}
        {choosing && rubric === null ? (
          <LibraryPicker
            from="readable"
            label={t("writer.pick.list")}
            searchLabel={t("writer.feedback.rubric.search")}
            value={[]}
            onChange={(value) => {
              setRubric(value[0] ?? null);
              setChoosing(false);
            }}
          />
        ) : null}
      </fieldset>
      {busy ? (
        <output className="eulen-writer-drafting">
          <Spinner />
          <span>{t(waiting ? "writer.feedback.waiting" : "writer.feedback.reading")}</span>
        </output>
      ) : null}
      {failure === null || busy ? null : (
        <AskFailureMessage
          failure={failure}
          words={{
            unsaved: t("writer.feedback.unsaved"),
            refused: t(
              rubric === null ? "writer.feedback.refused" : "writer.feedback.refusedRubric",
            ),
            tooLong: t("writer.feedback.tooLong"),
            gone: t(rubric === null ? "writer.refused.gone" : "writer.feedback.gone"),
            notReady: t("writer.feedback.notReady"),
            failed: t("writer.feedback.failed"),
          }}
        />
      )}
      <div className="eulen-writer-panel-actions">
        <Button
          type="submit"
          variant="accent"
          loading={busy}
          loadingLabel={t("writer.feedback.busy")}
        >
          {t("writer.feedback.ask")}
        </Button>
        {onBack === null ? null : (
          <Button variant="ghost" onClick={onBack}>
            {t("writer.feedback.back")}
          </Button>
        )}
      </div>
    </form>
  );
}

/** One criterion: its level and what it was, why, what was noticed with the words it is about, and what next. */
function CriterionView({
  criterion,
  compared,
  kind,
  onShowQuote,
}: {
  criterion: Criterion;
  compared: boolean;
  kind: string;
  onShowQuote: (quote: string) => void;
}) {
  const t = useT();
  const [word, variant] = LEVELS[criterion.level];
  const before = criterion.earlier_level;
  return (
    <li className="eulen-writer-criterion">
      <h3 dir="auto">{criterion.name}</h3>
      <p className="eulen-writer-criterion-level">
        <Badge variant={variant}>{t(word)}</Badge>
        {!compared || before === null ? null : (
          <span className="eulen-writer-muted">
            {before === criterion.level
              ? t("writer.feedback.levelSame")
              : t("writer.feedback.levelWas", { level: t(LEVELS[before][0]) })}
          </span>
        )}
      </p>
      <p dir="auto">{criterion.reason}</p>
      {criterion.progress === null ? null : (
        <div className="eulen-writer-said">
          <h4>{t("writer.feedback.progress")}</h4>
          <p dir="auto">{criterion.progress}</p>
        </div>
      )}
      {criterion.points.length === 0 ? null : (
        <ul className="eulen-writer-points">
          {criterion.points.map((point, index) => {
            const { quote } = point;
            return (
              <li key={index}>
                <p dir="auto">{point.comment}</p>
                {quote === null ? null : (
                  <>
                    <blockquote dir="auto">{quoteWords(kind, quote)}</blockquote>
                    <Button
                      variant="ghost"
                      size="sm"
                      leadingIcon={<LocateFixed strokeWidth={2} />}
                      onClick={() => onShowQuote(quote)}
                    >
                      {t("writer.feedback.show")}
                    </Button>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {criterion.next_step === null ? null : (
        <div className="eulen-writer-said">
          <h4>{t("writer.feedback.next")}</h4>
          <p dir="auto">{criterion.next_step}</p>
        </div>
      )}
    </li>
  );
}

/**
 * Feedback on the document (32-writer.md §4.8): what works and what to improve, criterion by criterion,
 * against the instructions or the rubric the work is judged by, each remark beside the student's own
 * words. Nothing in the document is changed by it. Asked again the same way, it says what moved.
 */
export function FeedbackPanel({
  document,
  asking,
  onShowQuote,
  onClose,
}: {
  document: WriterDocument;
  asking: ReturnType<typeof useAskingFeedback>;
  /** Shows the quoted words where they stand; false where they no longer do. */
  onShowQuote: (quote: string) => boolean;
  onClose: () => void;
}) {
  const t = useT();
  const intl = useIntl();
  const query = useFeedback(document.id);
  const all = query.data ?? [];
  const [chosen, setChosen] = useState<string | null>(null);
  const [again, setAgain] = useState(false);
  const shown = all.find((each) => each.id === chosen) ?? all[0] ?? null;
  // Feedback that came after all says more than that it did not come.
  const cameAfterAll =
    asking.failure !== null && (all[0]?.id ?? null) !== (asking.form?.newest ?? null);
  const failure = cameAfterAll ? null : asking.failure;
  const when = (feedback: Feedback) =>
    intl.formatDate(feedback.created_at, { dateStyle: "medium", timeStyle: "short" });

  const show = (quote: string) => {
    if (!onShowQuote(quote)) {
      toast({ title: t("writer.feedback.quoteGone"), id: "writer-feedback-quote" });
    }
  };

  let body;
  if (query.isPending) body = <Placeholder variant="lines" count={5} />;
  else if (query.isError && query.data === undefined) {
    body = (
      <div className="eulen-writer-pick-state" role="alert">
        <p>{t("writer.feedback.loadFailed")}</p>
        <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
          {t("writer.tryAgain")}
        </Button>
      </div>
    );
  } else if (shown === null || (again && !cameAfterAll) || asking.busy || failure !== null) {
    body = (
      <AskForm
        last={all[0] ?? null}
        form={asking.form}
        busy={asking.busy}
        waiting={asking.waiting}
        failure={failure}
        onAsk={(instructions, rubric) => {
          // Whatever comes next is the newest, and is what is read then.
          setChosen(null);
          void asking.ask(instructions, rubric).then((given) => {
            if (given === null) return;
            setChosen(given);
            setAgain(false);
          });
        }}
        onBack={
          shown === null || asking.busy
            ? null
            : () => {
                setAgain(false);
                asking.clear();
              }
        }
      />
    );
  } else {
    const compared = all.find((each) => each.id === shown.compared_with_id);
    body = (
      <>
        {all.length > 1 ? (
          <Select
            label={t("writer.feedback.which")}
            size="sm"
            value={shown.id}
            options={all.map((each) => ({ value: each.id, label: when(each) }))}
            onValueChange={setChosen}
          />
        ) : (
          <p className="eulen-writer-muted">
            <time dateTime={shown.created_at}>{when(shown)}</time>
          </p>
        )}
        {shown.version < document.version ? (
          <p className="eulen-writer-muted">{t("writer.feedback.edited")}</p>
        ) : null}
        {shown.rubric_title === null ? null : (
          <p className="eulen-writer-muted">
            {t("writer.feedback.rubricUsed", { title: isolate(shown.rubric_title) })}
          </p>
        )}
        {compared === undefined ? null : (
          <p className="eulen-writer-muted">
            {t("writer.feedback.compared", { when: when(compared) })}
          </p>
        )}
        <p dir="auto">{shown.summary}</p>
        <ol className="eulen-writer-criteria">
          {shown.criteria.map((criterion, index) => (
            <CriterionView
              key={index}
              criterion={criterion}
              compared={shown.compared_with_id !== null}
              kind={document.kind}
              onShowQuote={show}
            />
          ))}
        </ol>
        <p className="eulen-writer-muted">{t("writer.feedback.guidance")}</p>
        {shown.instructions === null ? null : (
          <Disclosure label={t("writer.feedback.instructionsUsed")}>
            <p className="eulen-writer-given" dir="auto">
              {shown.instructions}
            </p>
          </Disclosure>
        )}
        <div className="eulen-writer-panel-actions">
          <Button
            variant="outline"
            onClick={() => {
              asking.clear();
              setAgain(true);
            }}
          >
            {t("writer.feedback.again")}
          </Button>
        </div>
      </>
    );
  }

  return (
    <section
      className="eulen-writer-panel eulen-writer-feedback"
      aria-labelledby={titleId(document.id)}
    >
      <div className="eulen-studio-panel-head">
        <h2 id={titleId(document.id)} tabIndex={-1} className="eulen-writer-panel-title">
          {t("writer.feedback.title")}
        </h2>
        <Tooltip label={t("writer.feedback.close")} side="bottom">
          <IconButton
            label={t("writer.feedback.close")}
            variant="ghost"
            size="sm"
            onClick={onClose}
          >
            <X strokeWidth={2} />
          </IconButton>
        </Tooltip>
      </div>
      {body}
    </section>
  );
}
