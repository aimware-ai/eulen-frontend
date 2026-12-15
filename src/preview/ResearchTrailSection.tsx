import { useEffect, useMemo, useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../components/button";
import { AssistantMessage } from "../components/message";
import { ResearchTrailPlaceholder, RunStatusCard, type RunStatus } from "../components/run-status";
import { ResearchTrail, TrailI18n } from "../components/run-status/ResearchTrail";
import { Answer } from "../features/answer";
import { revealDuration, revealedText } from "../features/research/follow";
import { stepsOf, trailView } from "../features/research/trail";
import { useReducedMotion } from "../lib/motion/reduced-motion";
import type { MessageId } from "./messages";
import { Section, Specimen, useT } from "./Specimen";
import { useLater } from "./timers";

/*
 * The Research trail in the design playground (components/ResearchTrail.md): a run's steps as the
 * backend sends them (eulen-backend #195), grouped by the same code the conversation uses
 * (features/research/trail.ts), and a report revealed as the conversation reveals it. Demo values for
 * the playground only, compiled out of production builds.
 */

type T = (id: MessageId) => string;

/** One step as the run's stream carries it. */
function step(seq: number, kind: string, sub: string | null, fields: Record<string, unknown> = {}) {
  return {
    id: `00000000-0000-4000-8000-${String(seq).padStart(12, "0")}`,
    seq,
    round: seq < 8 ? 1 : 2,
    kind,
    sub_question_id: sub,
    ...fields,
  };
}

/** A run of two rounds: a plan of two parts, a third added by the second round's plan, then writing. */
function script(t: T): unknown[] {
  return [
    step(1, "plan", null, {
      sub_questions: [
        { id: "1", text: t("demo.trail.sub1") },
        { id: "2", text: t("demo.trail.sub2") },
      ],
    }),
    step(2, "searching", "1", { query: t("demo.trail.query1") }),
    step(3, "searching", "2", { query: t("demo.trail.query2") }),
    step(4, "source", "1", { title: t("demo.trail.source1") }),
    step(5, "source", "1", { title: t("demo.trail.source2") }),
    step(6, "note", "1", { text: t("demo.trail.note1"), state: "supported" }),
    step(7, "note", "2", { text: null, state: "open" }),
    step(8, "plan", null, { sub_questions: [{ id: "3", text: t("demo.trail.sub3") }] }),
    step(9, "searching", "3", { query: t("demo.trail.query4") }),
    step(10, "searching", "2", { query: t("demo.trail.query3") }),
    step(11, "source", "3", { title: t("demo.trail.source3") }),
    step(12, "note", "3", { text: t("demo.trail.note3"), state: "supported" }),
    step(13, "note", "2", { text: null, state: "unresolved" }),
    step(14, "writing", null),
  ];
}

function LiveTrail() {
  const t = useT();
  const later = useLater();
  const reduced = useReducedMotion();
  const steps = useMemo(() => script(t), [t]);
  const [status, setStatus] = useState<RunStatus>("queued");
  const [taken, setTaken] = useState(0);
  const [cancelling, setCancelling] = useState(false);
  const [revealFrom, setRevealFrom] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const report = t("demo.trail.report");
  const duration = revealDuration(report.length, reduced, false);
  const view = trailView(stepsOf(steps.slice(0, taken)));

  useEffect(() => {
    if (revealFrom === null) return undefined;
    const timer = window.setInterval(() => setNow(performance.now()), 60);
    return () => window.clearInterval(timer);
  }, [revealFrom]);
  const revealing = revealFrom !== null && now - revealFrom < duration;

  return (
    <div className="pg-chat-stack">
      <div className="pg-chat-row">
        <Button
          size="sm"
          variant="outline"
          disabled={status !== "queued"}
          onClick={() => setStatus("running")}
        >
          {t("demo.run.start")}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={status !== "running" || taken >= steps.length}
          onClick={() => setTaken(taken + 1)}
        >
          {t("demo.trail.next")}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={status !== "running" || !view.writing}
          onClick={() => {
            setStatus("completed");
            const start = performance.now();
            setNow(start);
            setRevealFrom(start);
          }}
        >
          {t("demo.run.finish")}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setStatus("queued");
            setTaken(0);
            setRevealFrom(null);
            setCancelling(false);
          }}
        >
          {t("demo.run.reset")}
        </Button>
      </div>
      <AssistantMessage
        lead={
          <ResearchTrail
            status={status}
            question={t("demo.trail.question")}
            questions={view.questions}
            planned={view.planned}
            writing={view.writing}
            sources={view.sources}
            milestones={view.milestones}
            cancelling={cancelling}
            onCancel={() => {
              setCancelling(true);
              later(() => {
                setCancelling(false);
                setStatus("cancelled");
              }, 1_200);
            }}
          />
        }
      >
        {revealFrom === null ? null : (
          <Answer
            content={revealedText(report, now - revealFrom, duration)}
            streaming={revealing}
          />
        )}
      </AssistantMessage>
    </div>
  );
}

function WatchedRun() {
  const t = useT();
  const intl = useIntl();
  return (
    <RunStatusCard
      kind="research"
      status="running"
      rounds={2}
      question={t("demo.trail.question")}
      detail={intl.formatMessage({ id: "trail.watching" })}
    />
  );
}

export function ResearchTrailSection() {
  const t = useT();
  const all = trailView(stepsOf(script(t)));
  const stopped = trailView(stepsOf(script(t).slice(0, 9)));
  const unplanned = trailView(
    stepsOf([
      step(1, "searching", null, { query: t("demo.trail.query1") }),
      step(2, "source", null, { title: t("demo.trail.source1") }),
    ]),
  );
  return (
    <Section
      id="research-trail"
      title="section.researchTrail.title"
      lead="section.researchTrail.lead"
    >
      <Specimen title="researchTrail.live" caption="researchTrail.live.caption" layout="stack">
        <LiveTrail />
      </Specimen>
      <Specimen title="researchTrail.folded" caption="researchTrail.folded.caption" layout="stack">
        <AssistantMessage
          lead={
            <ResearchTrail
              status="completed"
              question={t("demo.trail.question")}
              questions={all.questions}
              planned={all.planned}
              writing={all.writing}
              sources={all.sources}
            />
          }
        >
          <Answer content={t("demo.trail.report")} />
        </AssistantMessage>
      </Specimen>
      <Specimen
        title="researchTrail.loading"
        caption="researchTrail.loading.caption"
        layout="stack"
      >
        <ResearchTrailPlaceholder question={t("demo.trail.question")} />
        <ResearchTrailPlaceholder question={t("demo.trail.question")} failed />
        {/* A question that wraps: the place kept is still the folded card's, line for line. */}
        <ResearchTrailPlaceholder question={t("demo.trail.questionLong")} />
        <ResearchTrail
          status="completed"
          question={t("demo.trail.questionLong")}
          questions={all.questions}
          planned={all.planned}
          writing={all.writing}
          sources={all.sources}
        />
        {/* A run from before steps were kept: the same place, saying so, with nothing to open. */}
        <ResearchTrail
          status="completed"
          question={t("demo.trail.question")}
          questions={[]}
          planned={false}
          writing={false}
          sources={0}
          stored
        />
      </Specimen>
      <Specimen title="researchTrail.ended" caption="researchTrail.ended.caption" layout="stack">
        <ResearchTrail
          status="cancelled"
          question={t("demo.trail.question")}
          questions={stopped.questions}
          planned={stopped.planned}
          writing={stopped.writing}
          sources={stopped.sources}
        />
        <ResearchTrail
          status="running"
          question={t("demo.trail.question")}
          questions={unplanned.questions}
          planned={unplanned.planned}
          writing={unplanned.writing}
          sources={unplanned.sources}
        />
      </Specimen>
      <Specimen
        title="researchTrail.watching"
        caption="researchTrail.watching.caption"
        layout="stack"
      >
        <TrailI18n>
          <WatchedRun />
        </TrailI18n>
      </Specimen>
    </Section>
  );
}
