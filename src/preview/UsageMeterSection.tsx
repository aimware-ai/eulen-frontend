import { useState } from "react";
import { type IntlShape, useIntl } from "react-intl";
import { Button, ButtonGroup, ButtonGroupItem } from "../components/button";

import { Switch } from "../components/switch";
import { toast } from "../components/toast/toast";
import {
  UsageMeter,
  type UsageMeterColumn,
  type UsageMeterPart,
  type UsageMeterState,
} from "../components/usage-meter";
import { Section, Specimen, useT } from "./Specimen";
import { useLater } from "./timers";

/*
 * Demo values for the playground only: this file is compiled out of production builds (vite.config.ts).
 * The clock is fixed at noon on 3 December 2026 (UTC), so every screenshot shows the same pace,
 * countdown and forecast.
 */

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const NOW = Date.UTC(2026, 11, 3, 12);

/** How long the playground pretends a new period's values take to arrive. */
const PERIOD_LOAD_MS = 700;

/** Credits, in the interface's language and plural rules. */
function useCredits(): (value: number) => string {
  const intl = useIntl();
  return (value) => intl.formatMessage({ id: "demo.usage.credits" }, { count: value });
}

function dayLabel(intl: IntlShape, time: number): string {
  return intl.formatDate(time, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
}

/** One column a day from `start`, with the values so far and stubs for the days to come. */
function dayColumns(
  intl: IntlShape,
  start: number,
  days: number,
  values: readonly number[],
): UsageMeterColumn[] {
  return Array.from({ length: days }, (_, index) => ({
    id: `day-${index}`,
    label: dayLabel(intl, start + index * DAY_MS),
    value: values[index] ?? null,
  }));
}

/* ---------- Parts, pace and use by day: the whole card ---------- */

const MONTH_START = Date.UTC(2026, 10, 16);
const MONTH_RESET = Date.UTC(2026, 11, 16);
const MONTH_ALLOWANCE = 10_000;
/** What each day used so far, 16 November to today; they add up to the parts below. */
const MONTH_DAYS = [
  186, 322, 457, 220, 356, 491, 254, 390, 525, 288, 423, 186, 322, 457, 220, 356, 491, 256,
];
const MONTH_PARTS = [
  { id: "chat", label: "demo.usage.part.chat", value: 2976 },
  { id: "research", label: "demo.usage.part.research", value: 1674 },
  { id: "council", label: "demo.usage.part.council", value: 1054 },
  { id: "writer", label: "demo.usage.part.writer", value: 496 },
] as const;
const USE_STEP = 1500;

/**
 * The footer's next step follows the meter: credits are offered only once the allowance is used up,
 * never sold ahead of it (eulen-backend `UsageResponse.overage_credits`).
 */
function nextStep(t: ReturnType<typeof useT>) {
  return ({ status }: UsageMeterState) =>
    status === "full" || status === "over" ? (
      <Button
        variant="primary"
        size="sm"
        className="pg-usage-footer-button"
        onClick={() => toast({ title: t("demo.usage.creditsAdded") })}
      >
        {t("demo.usage.addCredits")}
      </Button>
    ) : (
      <Button
        variant="secondary"
        size="sm"
        className="pg-usage-footer-button"
        onClick={() => toast({ title: t("demo.usage.plansOpened") })}
      >
        {t("demo.usage.comparePlans")}
      </Button>
    );
}

function FullMeter() {
  const intl = useIntl();
  const t = useT();
  const credits = useCredits();
  const [extra, setExtra] = useState(0);
  const parts: UsageMeterPart[] = MONTH_PARTS.map((part) => ({
    id: part.id,
    label: t(part.label),
    value: part.id === "chat" ? part.value + extra : part.value,
  }));
  const days = MONTH_DAYS.map((value, index) =>
    index === MONTH_DAYS.length - 1 ? value + extra : value,
  );
  return (
    <div className="pg-usage-stack">
      <UsageMeter
        title={t("demo.usage.credits.title")}
        description={t("demo.usage.plan.plus")}
        total={MONTH_ALLOWANCE}
        used={parts}
        formatQuantity={credits}
        startsAt={MONTH_START}
        resetsAt={MONTH_RESET}
        now={NOW}
        history={{
          label: t("demo.usage.history.day"),
          columns: dayColumns(intl, MONTH_START, 30, days),
        }}
        limits={[
          { id: "groups", label: t("demo.usage.limit.groups"), used: 4, total: 5 },
          {
            id: "storage",
            label: t("demo.usage.limit.storage"),
            used: 18.4,
            total: 50,
            format: { style: "unit", unit: "gigabyte", maximumFractionDigits: 1 },
          },
          { id: "notes", label: t("demo.usage.limit.notes"), used: 12, total: null },
        ]}
        footer={nextStep(t)}
      />
      <div className="pg-actions">
        <Button
          variant="secondary"
          size="sm"
          disabled={extra >= USE_STEP * 3}
          focusableWhenDisabled
          onClick={() => setExtra((value) => value + USE_STEP)}
        >
          {intl.formatMessage({ id: "demo.usage.use" }, { amount: credits(USE_STEP) })}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={extra === 0}
          focusableWhenDisabled
          onClick={() => setExtra(0)}
        >
          {t("demo.usage.reset")}
        </Button>
      </div>
    </div>
  );
}

/* ---------- One amount ---------- */

function SingleMeter() {
  const intl = useIntl();
  const t = useT();
  return (
    <UsageMeter
      title={t("demo.usage.searches.title")}
      total={600}
      used={212}
      formatQuantity={(value) =>
        intl.formatMessage({ id: "demo.usage.searches" }, { count: value })
      }
    />
  );
}

/* ---------- Day, week and month ---------- */

type Period = "day" | "week" | "month";

const PERIODS: readonly {
  value: Period;
  label: "demo.usage.period.day" | "demo.usage.period.week" | "demo.usage.period.month";
}[] = [
  { value: "day", label: "demo.usage.period.day" },
  { value: "week", label: "demo.usage.period.week" },
  { value: "month", label: "demo.usage.period.month" },
];

const DAY_START = Date.UTC(2026, 11, 3);
const DAY_HOURS = [0, 0, 0, 0, 0, 0, 0, 12, 34, 41, 52, 48];
const WEEK_START = Date.UTC(2026, 10, 30);
const WEEK_DAYS = [310, 245, 380, 165];

function PeriodMeter() {
  const intl = useIntl();
  const t = useT();
  const credits = useCredits();
  const later = useLater();
  // The period chosen, and the one whose values are on screen while the next loads.
  const [period, setPeriod] = useState<Period>("week");
  const [shown, setShown] = useState<Period>("week");

  const values = (() => {
    if (shown === "day") {
      return {
        total: 400,
        used: DAY_HOURS.reduce((sum, value) => sum + value, 0),
        startsAt: DAY_START,
        resetsAt: DAY_START + DAY_MS,
        history: {
          label: t("demo.usage.history.hour"),
          unit: "hour" as const,
          columns: Array.from({ length: 24 }, (_, hour) => ({
            id: `hour-${hour}`,
            label: intl.formatTime(DAY_START + hour * HOUR_MS, {
              hour: "numeric",
              minute: "2-digit",
              timeZone: "UTC",
            }),
            value: DAY_HOURS[hour] ?? null,
          })),
        },
      };
    }
    if (shown === "week") {
      return {
        total: 2500,
        used: WEEK_DAYS.reduce((sum, value) => sum + value, 0),
        startsAt: WEEK_START,
        resetsAt: WEEK_START + 7 * DAY_MS,
        history: {
          label: t("demo.usage.history.day"),
          columns: dayColumns(intl, WEEK_START, 7, WEEK_DAYS),
        },
      };
    }
    return {
      total: MONTH_ALLOWANCE,
      used: MONTH_DAYS.reduce((sum, value) => sum + value, 0),
      startsAt: MONTH_START,
      resetsAt: MONTH_RESET,
      history: {
        label: t("demo.usage.history.day"),
        columns: dayColumns(intl, MONTH_START, 30, MONTH_DAYS),
      },
    };
  })();

  return (
    <UsageMeter
      title={t("demo.usage.credits.title")}
      description={t("demo.usage.plan.plus")}
      formatQuantity={credits}
      now={NOW}
      {...values}
      status={period === shown ? "idle" : "pending"}
      action={
        <ButtonGroup size="xs" aria-label={t("demo.usage.period")}>
          {PERIODS.map((option) => (
            <ButtonGroupItem
              key={option.value}
              selected={period === option.value}
              onClick={() => {
                if (option.value === period) return;
                setPeriod(option.value);
                later(() => setShown(option.value), PERIOD_LOAD_MS);
              }}
            >
              {t(option.label)}
            </ButtonGroupItem>
          ))}
        </ButtonGroup>
      }
    />
  );
}

/* ---------- Over the allowance ---------- */

const RESEARCH_ALLOWANCE = 3000;

function OverMeter() {
  const intl = useIntl();
  const t = useT();
  const credits = useCredits();
  const [over, setOver] = useState(false);
  const council = over ? 1050 : 450;
  return (
    <div className="pg-usage-stack">
      <UsageMeter
        title={t("demo.usage.research.title")}
        total={RESEARCH_ALLOWANCE}
        used={[
          { id: "research", label: t("demo.usage.part.research"), value: 2400 },
          { id: "council", label: t("demo.usage.part.council"), value: council },
        ]}
        formatQuantity={credits}
        footer={nextStep(t)}
      />
      <div className="pg-actions">
        <Button
          variant="secondary"
          size="sm"
          disabled={over}
          focusableWhenDisabled
          onClick={() => setOver(true)}
        >
          {intl.formatMessage({ id: "demo.usage.use" }, { amount: credits(600) })}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={!over}
          focusableWhenDisabled
          onClick={() => setOver(false)}
        >
          {t("demo.usage.reset")}
        </Button>
      </div>
    </div>
  );
}

/* ---------- Caps ---------- */

const GIGABYTES = { style: "unit", unit: "gigabyte", maximumFractionDigits: 1 } as const;

function LimitsMeter() {
  const t = useT();
  return (
    <UsageMeter
      title={t("demo.usage.library.title")}
      total={250}
      used={96}
      format={GIGABYTES}
      limits={[
        { id: "members", label: t("demo.usage.limit.members"), used: 5, total: 5 },
        { id: "groups", label: t("demo.usage.limit.groups"), used: 3, total: 10 },
        { id: "uploads", label: t("demo.usage.limit.uploads"), used: 41, total: 50 },
        { id: "notes", label: t("demo.usage.limit.notes"), used: 12, total: null },
      ]}
    />
  );
}

/* ---------- Loading ---------- */

function LoadingMeters() {
  const t = useT();
  const credits = useCredits();
  const [loading, setLoading] = useState(true);
  return (
    <div className="pg-usage-stack">
      <Switch
        label={t("demo.usage.loadingSwitch")}
        checked={loading}
        onCheckedChange={setLoading}
      />
      <div className="pg-usage-row">
        {loading ? (
          <UsageMeter title={t("demo.usage.credits.title")} status="pending" />
        ) : (
          <UsageMeter
            title={t("demo.usage.credits.title")}
            total={MONTH_ALLOWANCE}
            used={6200}
            formatQuantity={credits}
          />
        )}
        <UsageMeter
          title={t("demo.usage.credits.title")}
          total={MONTH_ALLOWANCE}
          used={6200}
          formatQuantity={credits}
          status={loading ? "pending" : "idle"}
        />
      </div>
    </div>
  );
}

export function UsageMeterSection() {
  return (
    <Section id="usage-meter" title="section.usageMeter.title" lead="section.usageMeter.lead">
      <Specimen title="usageMeter.full" caption="usageMeter.full.caption" layout="start">
        <FullMeter />
      </Specimen>
      <Specimen title="usageMeter.single" caption="usageMeter.single.caption" layout="start">
        <SingleMeter />
      </Specimen>
      <Specimen title="usageMeter.periods" caption="usageMeter.periods.caption" layout="start">
        <PeriodMeter />
      </Specimen>
      <Specimen
        title="usageMeter.overAllowance"
        caption="usageMeter.overAllowance.caption"
        layout="start"
      >
        <OverMeter />
      </Specimen>
      <Specimen title="usageMeter.limits" caption="usageMeter.limits.caption" layout="start">
        <LimitsMeter />
      </Specimen>
      <Specimen title="usageMeter.pending" caption="usageMeter.pending.caption" layout="start">
        <LoadingMeters />
      </Specimen>
    </Section>
  );
}
