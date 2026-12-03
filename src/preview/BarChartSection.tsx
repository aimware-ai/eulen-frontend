import { useState } from "react";
import { type IntlShape, useIntl } from "react-intl";
import { BarChart, type BarChartDatum } from "../components/bar-chart";
import { Button } from "../components/button";
import { Card } from "../components/card";
import { Switch } from "../components/switch";
import { toast } from "../components/toast/toast";
import type { MessageId } from "../lib/i18n/messages";
import { Section, Specimen, useT } from "./Specimen";
import { useLater } from "./timers";

/*
 * Demo values for the playground only: this file is compiled out of production builds (vite.config.ts).
 * Dates are fixed, so every screenshot shows the same week, month and year.
 */

const HOURS = {
  style: "unit",
  unit: "hour",
  unitDisplay: "short",
  maximumFractionDigits: 2,
} as const;

const MINUTES = {
  style: "unit",
  unit: "minute",
  unitDisplay: "short",
  maximumFractionDigits: 0,
} as const;

/** How long the playground pretends values take to arrive. */
const LOAD_MS = 700;

const WEEK_START = Date.UTC(2026, 10, 30);
const DAY_MS = 86_400_000;
const WEEK_HOURS = [1.5, 0.75, 2, 1.25, 0, 2.5, 1];
const LAST_WEEK_HOURS = [1, 1.5, 0.5, 2, 1.25, 1.75, 0.75];
const MONTH_HOURS = [6.5, 8, 5.25, 9, 4.5];
const YEAR_HOURS = [22, 30, 41, 35, 28, 12, 6, 10, 38, 44, 40, 9];

/** Days of one week, named in the interface's language and calendar. */
function weekDays(
  intl: IntlShape,
  values: readonly (number | null | readonly (number | null)[])[],
): BarChartDatum[] {
  return values.map((value, index) => {
    const date = WEEK_START + index * DAY_MS;
    return {
      id: `day-${index}`,
      label: intl.formatDate(date, { weekday: "short", timeZone: "UTC" }),
      longLabel: intl.formatDate(date, {
        weekday: "long",
        day: "numeric",
        month: "long",
        timeZone: "UTC",
      }),
      value,
    };
  });
}

function monthWeeks(intl: IntlShape): BarChartDatum[] {
  return MONTH_HOURS.map((value, index) => {
    const date = Date.UTC(2026, 10, 2 + index * 7);
    const day = intl.formatDate(date, { day: "numeric", month: "short", timeZone: "UTC" });
    return {
      id: `week-${index}`,
      label: day,
      longLabel: intl.formatMessage(
        { id: "demo.chart.weekOf" },
        { date: intl.formatDate(date, { day: "numeric", month: "long", timeZone: "UTC" }) },
      ),
      value,
    };
  });
}

function yearMonths(intl: IntlShape): BarChartDatum[] {
  return YEAR_HOURS.map((value, index) => {
    const date = Date.UTC(2026, index, 1);
    return {
      id: `month-${index}`,
      label: intl.formatDate(date, { month: "narrow", timeZone: "UTC" }),
      longLabel: intl.formatDate(date, { month: "long", year: "numeric", timeZone: "UTC" }),
      value,
    };
  });
}

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

type Period = "week" | "month" | "year";

const PERIODS: readonly { value: Period; label: MessageId; total: MessageId }[] = [
  { value: "week", label: "demo.chart.period.week", total: "demo.chart.total.week" },
  { value: "month", label: "demo.chart.period.month", total: "demo.chart.total.month" },
  { value: "year", label: "demo.chart.period.year", total: "demo.chart.total.year" },
];

/** A week is counted in minutes, a month or a year in hours: the format changes with the period. */
function periodValues(intl: IntlShape, period: Period) {
  if (period === "month") return { data: monthWeeks(intl), total: sum(MONTH_HOURS), format: HOURS };
  if (period === "year") return { data: yearMonths(intl), total: sum(YEAR_HOURS), format: HOURS };
  const minutes = WEEK_HOURS.map((hours) => hours * 60);
  return { data: weekDays(intl, minutes), total: sum(minutes), format: MINUTES };
}

/** Period tabs: the page loads the new period's values, the bars ease to them, the total rolls. */
function PeriodChart() {
  const intl = useIntl();
  const t = useT();
  const later = useLater();
  // The period chosen, and the one whose values are on screen while the next loads.
  const [period, setPeriod] = useState<Period>("week");
  const [shown, setShown] = useState<Period>("week");
  const { data, total, format } = periodValues(intl, shown);
  const totalLabel =
    PERIODS.find((option) => option.value === shown)?.total ?? "demo.chart.total.week";
  return (
    <BarChart
      title={t("demo.chart.studyTime")}
      data={data}
      format={format}
      summary={{ label: t(totalLabel), value: total }}
      periods={PERIODS.map((option) => ({ value: option.value, label: t(option.label) }))}
      period={period}
      onPeriodChange={(next) => {
        const chosen = PERIODS.find((option) => option.value === next)?.value;
        if (chosen === undefined) return;
        setPeriod(chosen);
        later(() => setShown(chosen), LOAD_MS);
      }}
      status={period === shown ? "idle" : "pending"}
      empty={{ message: t("demo.chart.empty") }}
    />
  );
}

const SESSION_MINUTES = 45;

/** Logging a session grows today's bar and rolls the total; the total rolls back as well. */
function RollingChart() {
  const intl = useIntl();
  const t = useT();
  const [today, setToday] = useState(WEEK_HOURS[3] ?? 0);
  const hours = WEEK_HOURS.map((value, index) => (index === 3 ? today : value));
  return (
    <div className="pg-chart-stack">
      <BarChart
        title={t("demo.chart.studyTime")}
        data={weekDays(intl, hours)}
        format={HOURS}
        summary={{ label: t("demo.chart.total.week"), value: sum(hours) }}
        empty={{ message: t("demo.chart.empty") }}
      />
      <div className="pg-actions">
        <Button
          variant="secondary"
          size="sm"
          disabled={today >= 4}
          focusableWhenDisabled
          onClick={() => setToday((value) => value + SESSION_MINUTES / 60)}
        >
          {intl.formatMessage({ id: "demo.chart.logSession" }, { minutes: SESSION_MINUTES })}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={today === WEEK_HOURS[3]}
          focusableWhenDisabled
          onClick={() => setToday(WEEK_HOURS[3] ?? 0)}
        >
          {t("demo.chart.reset")}
        </Button>
      </div>
    </div>
  );
}

/** Two series: this week against last week, day by day. */
function ComparisonChart() {
  const intl = useIntl();
  const t = useT();
  return (
    <BarChart
      title={t("demo.chart.studyTime")}
      series={[
        { id: "this-week", label: t("demo.chart.thisWeek") },
        { id: "last-week", label: t("demo.chart.lastWeek") },
      ]}
      data={weekDays(
        intl,
        WEEK_HOURS.map((hours, index) => [hours, LAST_WEEK_HOURS[index] ?? null]),
      )}
      format={HOURS}
      summary={{ label: t("demo.chart.total.week"), value: sum(WEEK_HOURS) }}
      empty={{ message: t("demo.chart.empty") }}
    />
  );
}

/** Below zero: each day's study time against the same day last week. */
function SignedChart() {
  const intl = useIntl();
  const t = useT();
  const change = WEEK_HOURS.map((hours, index) => hours - (LAST_WEEK_HOURS[index] ?? 0));
  const format = { ...HOURS, signDisplay: "exceptZero" } as const;
  return (
    <BarChart
      title={t("demo.chart.change")}
      data={weekDays(intl, change)}
      format={format}
      summary={{ label: t("demo.chart.netChange"), value: sum(change) }}
      empty={{ message: t("demo.chart.empty") }}
    />
  );
}

/** A day without a quiz has no score: "no data", never zero. The page sets the axis to quarters. */
const QUIZ_SCORES = [0.8, null, 0.65, null, 0.9, 1, null];

function MissingChart() {
  const intl = useIntl();
  const t = useT();
  const taken = QUIZ_SCORES.filter((score) => score !== null);
  return (
    <BarChart
      title={t("demo.chart.quizScores")}
      data={weekDays(intl, QUIZ_SCORES)}
      format={{ style: "percent", maximumFractionDigits: 0 }}
      max={1}
      ticks={[0, 0.25, 0.5, 0.75, 1]}
      summary={{ label: t("demo.chart.averageScore"), value: sum(taken) / taken.length }}
      empty={{ message: t("demo.chart.quiz.empty") }}
    />
  );
}

const SUBJECTS: readonly { id: string; label: MessageId; words: number }[] = [
  { id: "chemistry", label: "demo.chart.subject.chemistry", words: 184_250 },
  { id: "history", label: "demo.chart.subject.history", words: 1_240_800 },
  { id: "literature", label: "demo.chart.subject.literature", words: 96_400 },
  { id: "biology", label: "demo.chart.subject.biology", words: 612_000 },
  { id: "economics", label: "demo.chart.subject.economics", words: 2_050_300 },
];

/** Long names wrap under their bars; large numbers shorten on the axis and stay exact when read. */
function LongChart() {
  const t = useT();
  return (
    <BarChart
      title={t("demo.chart.wordsRead")}
      data={SUBJECTS.map((subject) => ({
        id: subject.id,
        label: t(subject.label),
        value: subject.words,
      }))}
      format={{ maximumFractionDigits: 0 }}
      summary={{
        label: t("demo.chart.total.term"),
        value: sum(SUBJECTS.map((subject) => subject.words)),
      }}
      empty={{ message: t("demo.chart.words.empty") }}
    />
  );
}

const QUESTIONS = [12, 25, 18, 30, 9, 22, 12];

function CompactChart() {
  const intl = useIntl();
  const t = useT();
  return (
    <Card size="sm" className="pg-chart-card">
      <BarChart
        variant="compact"
        title={t("demo.chart.questions")}
        data={weekDays(intl, QUESTIONS)}
        summary={{ label: t("demo.chart.thisWeek"), value: sum(QUESTIONS) }}
        empty={{ message: t("demo.chart.questions.empty") }}
      />
    </Card>
  );
}

/** One day reached the plan's daily limit: its bar fills its track and carries the limit's mark. */
const MESSAGES_A_DAY = [32, 18, 50, 41, 27, 12, 36];
const DAILY_LIMIT = 50;

function LimitChart() {
  const intl = useIntl();
  const t = useT();
  return (
    <BarChart
      title={t("demo.chart.messages")}
      data={weekDays(intl, MESSAGES_A_DAY)}
      limit={DAILY_LIMIT}
      format={{ maximumFractionDigits: 0 }}
      summary={{
        label: t("demo.chart.average"),
        value: sum(MESSAGES_A_DAY) / MESSAGES_A_DAY.length,
      }}
      empty={{ message: t("demo.chart.messages.empty") }}
    />
  );
}

function EmptyChart() {
  const t = useT();
  return (
    <BarChart
      title={t("demo.chart.studyTime")}
      data={[]}
      format={HOURS}
      empty={{
        message: t("demo.chart.empty"),
        action: (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => toast({ title: t("demo.chart.sessionStarted") })}
          >
            {t("demo.chart.startSession")}
          </Button>
        ),
      }}
    />
  );
}

/** The page could not load the values: it says so with a way to try again, which loads them. */
function ErrorChart() {
  const intl = useIntl();
  const t = useT();
  const later = useLater();
  const [status, setStatus] = useState<"error" | "pending" | "idle">("error");
  return (
    <BarChart
      title={t("demo.chart.studyTime")}
      data={status === "idle" ? weekDays(intl, WEEK_HOURS) : []}
      format={HOURS}
      status={status}
      {...(status === "idle"
        ? { summary: { label: t("demo.chart.total.week"), value: sum(WEEK_HOURS) } }
        : {})}
      empty={{ message: t("demo.chart.empty") }}
      error={{
        message: t("demo.chart.errorMessage"),
        action: (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setStatus("pending");
              later(() => setStatus("idle"), LOAD_MS);
            }}
          >
            {t("demo.chart.retry")}
          </Button>
        ),
      }}
    />
  );
}

/** Loading, first with nothing on screen, then over the values already there. */
function LoadingCharts() {
  const intl = useIntl();
  const t = useT();
  const [loading, setLoading] = useState(true);
  const data = weekDays(intl, WEEK_HOURS);
  return (
    <div className="pg-chart-stack">
      <Switch
        label={t("demo.chart.loadingSwitch")}
        checked={loading}
        onCheckedChange={setLoading}
      />
      <div className="pg-chart-row">
        <BarChart
          title={t("demo.chart.studyTime")}
          data={loading ? [] : data}
          format={HOURS}
          status={loading ? "pending" : "idle"}
          {...(loading
            ? {}
            : { summary: { label: t("demo.chart.total.week"), value: sum(WEEK_HOURS) } })}
          empty={{ message: t("demo.chart.empty") }}
        />
        <BarChart
          title={t("demo.chart.studyTime")}
          data={data}
          format={HOURS}
          status={loading ? "pending" : "idle"}
          summary={{ label: t("demo.chart.total.week"), value: sum(WEEK_HOURS) }}
          empty={{ message: t("demo.chart.empty") }}
        />
      </div>
    </div>
  );
}

export function BarChartSection() {
  return (
    <Section id="bar-chart" title="section.barChart.title" lead="section.barChart.lead">
      <Specimen title="barChart.withPeriods" caption="barChart.withPeriods.caption" layout="start">
        <div className="pg-chart">
          <PeriodChart />
        </div>
      </Specimen>
      <Specimen title="barChart.rolling" caption="barChart.rolling.caption" layout="start">
        <div className="pg-chart">
          <RollingChart />
        </div>
      </Specimen>
      <Specimen title="barChart.series" caption="barChart.series.caption" layout="start">
        <div className="pg-chart">
          <ComparisonChart />
        </div>
      </Specimen>
      <Specimen title="barChart.signed" caption="barChart.signed.caption" layout="start">
        <div className="pg-chart">
          <SignedChart />
        </div>
      </Specimen>
      <Specimen title="barChart.missing" caption="barChart.missing.caption" layout="start">
        <div className="pg-chart">
          <MissingChart />
        </div>
      </Specimen>
      <Specimen title="barChart.long" caption="barChart.long.caption" layout="start">
        <div className="pg-chart">
          <LongChart />
        </div>
      </Specimen>
      <Specimen title="barChart.compact" caption="barChart.compact.caption" layout="start">
        <CompactChart />
      </Specimen>
      <Specimen title="barChart.limit" caption="barChart.limit.caption" layout="start">
        <div className="pg-chart">
          <LimitChart />
        </div>
      </Specimen>
      <Specimen title="barChart.empty" caption="barChart.empty.caption" layout="start">
        <div className="pg-chart">
          <EmptyChart />
        </div>
      </Specimen>
      <Specimen title="barChart.error" caption="barChart.error.caption" layout="start">
        <div className="pg-chart">
          <ErrorChart />
        </div>
      </Specimen>
      <Specimen title="barChart.pending" caption="barChart.pending.caption" layout="start">
        <LoadingCharts />
      </Specimen>
    </Section>
  );
}
