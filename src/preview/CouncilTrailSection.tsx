import { useEffect, useMemo, useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../components/button";
import { AssistantMessage } from "../components/message";
import { ResearchTrailPlaceholder, RunStatusCard, type RunStatus } from "../components/run-status";
import { CouncilTrail, CouncilTrailI18n } from "../components/run-status/CouncilTrail";
import { Answer } from "../features/answer";
import { stepsOf, trailView } from "../features/council/trail";
import { revealDuration, revealedText } from "../features/run-trail/reveal";
import { useReducedMotion } from "../lib/motion/reduced-motion";
import type { MessageId } from "./messages";
import { Section, Specimen, useT } from "./Specimen";
import { useLater } from "./timers";

/*
 * The Council trail in the design playground (components/CouncilTrail.md, PerspectiveRow.md): a
 * session's steps as the backend sends them, grouped by the same code the conversation uses
 * (features/council/trail.ts), and an answer revealed as the conversation reveals it. Demo values for
 * the playground only, compiled out of production builds.
 */

type T = (id: MessageId) => string;

const PERSPECTIVES = ["precision", "lateral", "practical", "skeptic"] as const;

/** A session: convened, four views (one sentence withheld), two reviews (one withheld), writing. */
function script(t: T): unknown[] {
  return [
    {
      id: "s1",
      seq: 1,
      kind: "convened",
      perspectives: PERSPECTIVES.map((label, index) => ({ id: `p${index + 1}`, label })),
    },
    {
      id: "s2",
      seq: 2,
      kind: "take",
      perspective_id: "p3",
      conclusion: t("demo.council.practical"),
    },
    {
      id: "s3",
      seq: 3,
      kind: "take",
      perspective_id: "p1",
      conclusion: t("demo.council.precision"),
    },
    { id: "s4", seq: 4, kind: "take", perspective_id: "p4", conclusion: t("demo.council.skeptic") },
    { id: "s5", seq: 5, kind: "take", perspective_id: "p2", conclusion: null },
    { id: "s6", seq: 6, kind: "review", perspective_id: "p4", note: t("demo.council.review") },
    { id: "s7", seq: 7, kind: "review", perspective_id: "p1", note: null },
    { id: "s8", seq: 8, kind: "review", perspective_id: "p2", note: null },
    { id: "s9", seq: 9, kind: "review", perspective_id: "p3", note: null },
    { id: "s10", seq: 10, kind: "writing" },
  ];
}

function FullView() {
  const t = useT();
  return <Answer content={t("demo.council.full")} />;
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
  const answer = t("demo.council.answer");
  const duration = revealDuration(answer.length, reduced, false);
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
          disabled={status !== "running" || view.phase !== "writing"}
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
          <CouncilTrail
            status={status}
            question={t("demo.council.question")}
            phase={revealFrom === null ? view.phase : "writing"}
            perspectives={view.perspectives}
            milestones={view.milestones}
            cancelling={cancelling}
            onCancel={() => {
              setCancelling(true);
              later(() => {
                setCancelling(false);
                setStatus("cancelled");
              }, 1_200);
            }}
            renderFullView={() => <FullView />}
          />
        }
      >
        {revealFrom === null ? null : (
          <Answer
            content={revealedText(answer, now - revealFrom, duration)}
            streaming={revealing}
          />
        )}
      </AssistantMessage>
    </div>
  );
}

function WatchedSession() {
  const intl = useIntl();
  return (
    <RunStatusCard
      kind="council"
      status="running"
      // The question and the steps are the asker's alone: a member sees whose it is and that it works.
      question={intl.formatMessage(
        { id: "run.council.asked" },
        { name: intl.formatMessage({ id: "person.unnamed" }) },
      )}
      detail={intl.formatMessage({ id: "council.trail.watching" })}
    />
  );
}

export function CouncilTrailSection() {
  const t = useT();
  const all = trailView(stepsOf(script(t)));
  const stopped = trailView(stepsOf(script(t).slice(0, 3)));
  return (
    <Section id="council-trail" title="section.councilTrail.title" lead="section.councilTrail.lead">
      <Specimen title="councilTrail.live" caption="councilTrail.live.caption" layout="stack">
        <LiveTrail />
      </Specimen>
      <Specimen title="councilTrail.folded" caption="councilTrail.folded.caption" layout="stack">
        <AssistantMessage
          lead={
            <CouncilTrail
              status="completed"
              question={t("demo.council.question")}
              phase={all.phase}
              perspectives={all.perspectives}
              renderFullView={() => <FullView />}
            />
          }
        >
          <Answer content={t("demo.council.answer")} />
        </AssistantMessage>
      </Specimen>
      <Specimen title="councilTrail.loading" caption="councilTrail.loading.caption" layout="stack">
        <ResearchTrailPlaceholder kind="council" question={t("demo.council.question")} />
        <ResearchTrailPlaceholder kind="council" question={t("demo.council.question")} failed />
        <CouncilTrail
          status="completed"
          question={t("demo.council.question")}
          phase={all.phase}
          perspectives={all.perspectives}
          stored
        />
        {/* A session from before steps were kept: the same place, saying so, with nothing to open. */}
        <CouncilTrail
          status="completed"
          question={t("demo.council.question")}
          phase="starting"
          perspectives={[]}
          stored
        />
      </Specimen>
      <Specimen title="councilTrail.ended" caption="councilTrail.ended.caption" layout="stack">
        <CouncilTrail
          status="cancelled"
          question={t("demo.council.question")}
          phase={stopped.phase}
          perspectives={stopped.perspectives}
          expanded
        />
        <CouncilTrail
          status="failed"
          question={t("demo.council.question")}
          phase={all.phase}
          perspectives={all.perspectives}
        />
      </Specimen>
      <Specimen
        title="councilTrail.watching"
        caption="councilTrail.watching.caption"
        layout="stack"
      >
        <CouncilTrailI18n>
          <WatchedSession />
        </CouncilTrailI18n>
      </Specimen>
    </Section>
  );
}
