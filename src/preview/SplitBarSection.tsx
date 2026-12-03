import { useState } from "react";
import { useIntl } from "react-intl";
import { Button, ButtonGroup, ButtonGroupItem } from "../components/button";
import { SplitBar, type SplitBarSegment, type SplitBarStatus } from "../components/split-bar";
import { Switch } from "../components/switch";
import { toast } from "../components/toast/toast";
import type { MessageId } from "../lib/i18n/messages";
import { Row, Section, Specimen, useT } from "./Specimen";
import { useLater } from "./timers";

/*
 * Demo values for the playground only: this file is compiled out of production builds (vite.config.ts).
 */

/** How long the playground pretends new values take to arrive. */
const LOAD_MS = 700;

const HOURS = { style: "unit", unit: "hour", maximumFractionDigits: 1 } as const;

type Period = "week" | "month" | "term";

const PERIODS: readonly { value: Period; label: MessageId }[] = [
  { value: "week", label: "demo.split.period.week" },
  { value: "month", label: "demo.split.period.month" },
  { value: "term", label: "demo.split.period.term" },
];

const COURSES = [
  "biology",
  "chemistry",
  "calculus",
  "statistics",
  "history",
  "writing",
] as const satisfies readonly string[];

const COURSE_LABEL: Record<(typeof COURSES)[number], MessageId> = {
  biology: "demo.split.course.biology",
  chemistry: "demo.split.course.chemistry",
  calculus: "demo.split.course.calculus",
  statistics: "demo.split.course.statistics",
  history: "demo.split.course.history",
  writing: "demo.split.course.writing",
};

/** Hours by course for each period; the same ids, so each part moves to its new share. */
const STUDY_HOURS: Record<Period, readonly number[]> = {
  week: [9.5, 6.5, 3, 2.5, 1.5, 0.5],
  month: [31, 28.5, 19, 11, 9.5, 4],
  term: [88, 104, 71, 36, 47, 18],
};

function studySegments(t: ReturnType<typeof useT>, period: Period): SplitBarSegment[] {
  return COURSES.map((id, index) => ({
    id,
    label: t(COURSE_LABEL[id]),
    value: STUDY_HOURS[period][index] ?? 0,
  }));
}

/* ---------- Parts of a whole, with periods ---------- */

function StudyTime() {
  const t = useT();
  const later = useLater();
  // The period chosen, and the one whose values are on screen while the next loads.
  const [period, setPeriod] = useState<Period>("week");
  const [shown, setShown] = useState<Period>("week");
  return (
    <div className="pg-split">
      <ButtonGroup size="sm" aria-label={t("demo.split.period")}>
        {PERIODS.map((option) => (
          <ButtonGroupItem
            key={option.value}
            selected={period === option.value}
            onClick={() => {
              if (option.value === period) return;
              setPeriod(option.value);
              later(() => setShown(option.value), LOAD_MS);
            }}
          >
            {t(option.label)}
          </ButtonGroupItem>
        ))}
      </ButtonGroup>
      <SplitBar
        title={t("demo.split.studyTime")}
        description={t("demo.split.studyTime.description")}
        totalLabel={t("demo.split.totalHours")}
        segments={studySegments(t, shown)}
        format={HOURS}
        status={period === shown ? "idle" : "pending"}
        empty={{ message: t("demo.split.empty") }}
      />
    </div>
  );
}

/* ---------- Formats and units ---------- */

function Units() {
  const intl = useIntl();
  const t = useT();
  return (
    <div className="pg-split">
      <SplitBar
        title={t("demo.split.cards.title")}
        totalLabel={t("demo.split.cards.total")}
        formatQuantity={(value) => intl.formatMessage({ id: "demo.split.cards" }, { count: value })}
        segments={[
          { id: "enzymes", label: t("demo.split.deck.enzymes"), value: 1240 },
          { id: "membranes", label: t("demo.split.deck.membranes"), value: 865 },
          { id: "genetics", label: t("demo.split.deck.genetics"), value: 612 },
          { id: "respiration", label: t("demo.split.deck.respiration"), value: 2 },
        ]}
        empty={{ message: t("demo.split.empty") }}
      />
    </div>
  );
}

/* ---------- Narrow parts, and a part of zero ---------- */

function NarrowParts() {
  const intl = useIntl();
  const t = useT();
  return (
    <div className="pg-split" data-narrow="">
      <SplitBar
        title={t("demo.split.sources.title")}
        formatQuantity={(value) =>
          intl.formatMessage({ id: "demo.split.sources" }, { count: value })
        }
        segments={[
          { id: "pdf", label: t("demo.split.source.pdf"), value: 212 },
          { id: "web", label: t("demo.split.source.web"), value: 64 },
          { id: "slides", label: t("demo.split.source.slides"), value: 18 },
          { id: "video", label: t("demo.split.source.video"), value: 3 },
          { id: "audio", label: t("demo.split.source.audio"), value: 1 },
          { id: "images", label: t("demo.split.source.images"), value: 0 },
        ]}
        empty={{ message: t("demo.split.empty") }}
      />
    </div>
  );
}

/* ---------- Many parts ---------- */

const TOPICS: readonly { id: string; label: MessageId; value: number }[] = [
  { id: "cells", label: "demo.split.topic.cells", value: 148 },
  { id: "enzymes", label: "demo.split.topic.enzymes", value: 121 },
  { id: "membranes", label: "demo.split.topic.membranes", value: 97 },
  { id: "genetics", label: "demo.split.topic.genetics", value: 88 },
  { id: "evolution", label: "demo.split.topic.evolution", value: 74 },
  { id: "ecology", label: "demo.split.topic.ecology", value: 63 },
  { id: "respiration", label: "demo.split.topic.respiration", value: 55 },
  { id: "photosynthesis", label: "demo.split.topic.photosynthesis", value: 49 },
  { id: "immunity", label: "demo.split.topic.immunity", value: 38 },
  { id: "hormones", label: "demo.split.topic.hormones", value: 31 },
  { id: "neurons", label: "demo.split.topic.neurons", value: 24 },
  { id: "proteins", label: "demo.split.topic.proteins", value: 19 },
  { id: "plants", label: "demo.split.topic.plants", value: 12 },
  { id: "microbes", label: "demo.split.topic.microbes", value: 7 },
];

function ManyParts() {
  const intl = useIntl();
  const t = useT();
  return (
    <div className="pg-split">
      <SplitBar
        title={t("demo.split.topics.title")}
        formatQuantity={(value) =>
          intl.formatMessage({ id: "demo.split.questions" }, { count: value })
        }
        segments={TOPICS.map((topic) => ({ ...topic, label: t(topic.label) }))}
        empty={{ message: t("demo.split.empty") }}
      />
    </div>
  );
}

/* ---------- One part ---------- */

function OnePart() {
  const intl = useIntl();
  const t = useT();
  return (
    <div className="pg-split">
      <SplitBar
        title={t("demo.split.single.title")}
        formatQuantity={(value) => intl.formatMessage({ id: "demo.split.notes" }, { count: value })}
        segments={[{ id: "biology", label: t("demo.split.course.biology"), value: 14 }]}
        empty={{ message: t("demo.split.empty") }}
      />
    </div>
  );
}

/* ---------- Loading, failed, empty, every part hidden ---------- */

function States() {
  const t = useT();
  const later = useLater();
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState<SplitBarStatus>("error");
  const segments = studySegments(t, "week");
  const common = {
    title: t("demo.split.studyTime"),
    totalLabel: t("demo.split.totalHours"),
    format: HOURS,
    empty: {
      message: t("demo.split.empty"),
      action: (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => toast({ title: t("demo.split.sessionStarted") })}
        >
          {t("demo.split.startSession")}
        </Button>
      ),
    },
  };
  return (
    <div className="pg-split">
      <Switch
        label={t("demo.split.loadingSwitch")}
        checked={loading}
        onCheckedChange={setLoading}
      />
      <Row label={t("splitBar.state.loading")}>
        <div className="pg-split">
          <SplitBar
            {...common}
            segments={loading ? [] : segments}
            status={loading ? "pending" : "idle"}
          />
          <SplitBar {...common} segments={segments} status={loading ? "pending" : "idle"} />
        </div>
      </Row>
      <Row label={t("splitBar.state.failed")}>
        <SplitBar
          {...common}
          segments={failure === "error" ? [] : segments}
          status={failure}
          error={{
            message: t("demo.split.failed"),
            action: (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setFailure("pending");
                  later(() => setFailure("idle"), LOAD_MS);
                }}
              >
                {t("demo.split.retry")}
              </Button>
            ),
          }}
        />
      </Row>
      <Row label={t("splitBar.state.empty")}>
        <SplitBar {...common} segments={[]} />
      </Row>
      <Row label={t("splitBar.state.allHidden")}>
        <SplitBar {...common} segments={segments} defaultHidden={COURSES} />
      </Row>
    </div>
  );
}

export function SplitBarSection() {
  return (
    <Section id="split-bar" title="section.splitBar.title" lead="section.splitBar.lead">
      <Specimen title="splitBar.full" caption="splitBar.full.caption" layout="start">
        <StudyTime />
      </Specimen>
      <Specimen title="splitBar.units" caption="splitBar.units.caption" layout="start">
        <Units />
      </Specimen>
      <Specimen title="splitBar.narrow" caption="splitBar.narrow.caption" layout="start">
        <NarrowParts />
      </Specimen>
      <Specimen title="splitBar.many" caption="splitBar.many.caption" layout="start">
        <ManyParts />
      </Specimen>
      <Specimen title="splitBar.single" caption="splitBar.single.caption" layout="start">
        <OnePart />
      </Specimen>
      <Specimen title="splitBar.states" caption="splitBar.states.caption" layout="start">
        <States />
      </Specimen>
    </Section>
  );
}
