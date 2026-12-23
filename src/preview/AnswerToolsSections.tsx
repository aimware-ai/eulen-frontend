import { useState } from "react";
import { useIntl } from "react-intl";
import { AnswerFeedback, type FeedbackValue } from "../components/answer-feedback";
import { FollowUps } from "../components/follow-ups";
import { AssistantMessage } from "../components/message";
import { SourcePicker, type SourceOption, type SourceSelection } from "../components/source-picker";
import { toast } from "../components/toast/toast";
import { Section, Specimen, useT } from "./Specimen";

/*
 * Demo values for the playground only: this file is compiled out of production builds (vite.config.ts).
 */

/** The Library as a search would find it: every item whose title holds what was typed. */
function useDemoLibrary(all: readonly SourceOption[]) {
  const [query, setQuery] = useState("");
  const needle = query.trim().toLocaleLowerCase();
  return {
    query,
    onQueryChange: setQuery,
    results: all.filter((item) => item.label.toLocaleLowerCase().includes(needle)),
    waiting: false,
    pending: false,
    failed: false,
    onRetry: () => undefined,
  };
}

function Sources({ withFiles, withStudies }: { withFiles: boolean; withStudies: boolean }) {
  const t = useT();
  const [value, setValue] = useState<SourceSelection | null>(null);
  const files: SourceOption[] = withFiles
    ? [
        { id: "f1", label: t("demo.sources.file1") },
        { id: "f2", label: t("demo.sources.file2") },
      ]
    : [];
  const library = useDemoLibrary([
    { id: "l1", label: t("demo.sources.item1"), description: t("library.scope.kind.upload") },
    { id: "l2", label: t("demo.sources.item2"), description: t("library.scope.kind.passage") },
    { id: "l3", label: t("demo.sources.item3"), description: t("library.scope.kind.reference") },
  ]);
  const courses = useDemoLibrary([
    { id: "c1", label: t("demo.sources.course1"), description: t("demo.sources.university") },
    { id: "c2", label: t("demo.sources.course2"), description: t("demo.sources.university") },
  ]);
  return (
    <SourcePicker
      value={value}
      onValueChange={setValue}
      files={files}
      library={library}
      documents={{
        results: [{ id: "d1", label: t("demo.sources.document1") }],
        pending: false,
        failed: false,
        onRetry: () => undefined,
        onMore: null,
      }}
      courses={courses}
      course={withStudies ? t("demo.sources.studies") : null}
      max={50}
    />
  );
}

function LibraryStates() {
  const t = useT();
  const [state, setState] = useState<"pending" | "failed">("failed");
  return (
    <SourcePicker
      value={null}
      onValueChange={() => undefined}
      files={[]}
      library={{
        query: "",
        onQueryChange: () => undefined,
        results: [],
        waiting: false,
        pending: state === "pending",
        failed: state === "failed",
        onRetry: () => setState("pending"),
      }}
      documents={{
        results: [],
        pending: state === "pending",
        failed: state === "failed",
        onRetry: () => setState("pending"),
        onMore: null,
      }}
      courses={{
        query: "",
        onQueryChange: () => undefined,
        results: [],
        pending: state === "pending",
        failed: state === "failed",
        onRetry: () => setState("pending"),
      }}
      course={t("demo.sources.studies")}
      max={50}
    />
  );
}

export function SourcePickerSection() {
  return (
    <Section id="source-picker" title="section.sourcePicker.title" lead="section.sourcePicker.lead">
      <Specimen title="sourcePicker.default" caption="sourcePicker.default.caption" layout="start">
        <Sources withFiles withStudies />
      </Specimen>
      <Specimen title="sourcePicker.new" caption="sourcePicker.new.caption" layout="start">
        <Sources withFiles={false} withStudies={false} />
      </Specimen>
      <Specimen title="sourcePicker.failed" caption="sourcePicker.failed.caption" layout="start">
        <LibraryStates />
      </Specimen>
    </Section>
  );
}

/** An answer as the chat shows it: its actions, Helpful and Not helpful among them. */
function RatedAnswer({ failing }: { failing: boolean }) {
  const t = useT();
  const [value, setValue] = useState<FeedbackValue | null>(null);
  return (
    <AssistantMessage
      copyText={t("demo.feedback.answer")}
      feedback={
        <AnswerFeedback
          value={value}
          reasons={[
            { id: "incorrect", label: t("answerFeedback.reason.incorrect") },
            { id: "not_what_i_asked", label: t("answerFeedback.reason.notWhatIAsked") },
            { id: "hard_to_follow", label: t("answerFeedback.reason.hardToFollow") },
            { id: "sources_dont_support", label: t("answerFeedback.reason.sourcesDontSupport") },
            { id: "too_long", label: t("answerFeedback.reason.tooLong") },
            { id: "unsafe", label: t("answerFeedback.reason.unsafe") },
          ]}
          onRate={(rating) =>
            setValue(rating === null ? null : { rating, reasons: [], note: null })
          }
          onDetails={(details) =>
            new Promise((resolve, reject) => {
              setTimeout(() => {
                if (failing) {
                  toast({ status: "failure", title: t("answerFeedback.detailsFailed") });
                  reject(new Error("demo"));
                  return;
                }
                setValue({ rating: "not_helpful", ...details });
                resolve(undefined);
              }, 700);
            })
          }
        />
      }
    >
      <p>{t("demo.feedback.answer")}</p>
    </AssistantMessage>
  );
}

export function AnswerFeedbackSection() {
  return (
    <Section
      id="answer-feedback"
      title="section.answerFeedback.title"
      lead="section.answerFeedback.lead"
    >
      <Specimen
        title="answerFeedback.default"
        caption="answerFeedback.default.caption"
        layout="start"
      >
        <RatedAnswer failing={false} />
      </Specimen>
      <Specimen
        title="answerFeedback.failed"
        caption="answerFeedback.failed.caption"
        layout="start"
      >
        <RatedAnswer failing />
      </Specimen>
    </Section>
  );
}

function AnswerWithFollowUps({ offline }: { offline: boolean }) {
  const t = useT();
  const intl = useIntl();
  return (
    <AssistantMessage
      copyText={t("demo.followUps.answer")}
      after={
        <FollowUps
          questions={[t("demo.followUps.q1"), t("demo.followUps.q2"), t("demo.followUps.q3")]}
          onAsk={(question) =>
            toast({ title: intl.formatMessage({ id: "demo.followUps.sent" }, { question }) })
          }
          disabled={offline}
        />
      }
    >
      <p>{t("demo.followUps.answer")}</p>
    </AssistantMessage>
  );
}

export function FollowUpsSection() {
  return (
    <Section id="follow-ups" title="section.followUps.title" lead="section.followUps.lead">
      <Specimen title="followUps.default" caption="followUps.default.caption" layout="start">
        <AnswerWithFollowUps offline={false} />
      </Specimen>
      <Specimen title="followUps.offline" caption="followUps.offline.caption" layout="start">
        <AnswerWithFollowUps offline />
      </Specimen>
    </Section>
  );
}
