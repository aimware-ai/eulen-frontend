import { createIntl } from "react-intl";
import { describe, expect, it } from "vitest";
import { ApiError } from "../../lib/api";
import { LOCALES } from "../../lib/i18n/locales";
import { MESSAGES as APP_MESSAGES } from "../../lib/i18n/messages";
import type { TaskRun } from "./api";
import { type MessageId, TASKS_MESSAGES } from "./messages";
import { costOf, outcomeOf, refusalOf, taskStatusOf } from "./words";

function formatFor(locale: "en" | "ar") {
  const intl = createIntl({
    locale: LOCALES[locale].intlLocale,
    messages: { ...APP_MESSAGES[locale], ...TASKS_MESSAGES[locale] },
    onError: (error) => {
      throw error;
    },
  });
  return (id: MessageId, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
}

const en = formatFor("en");
const ar = formatFor("ar");

function run(overrides: Partial<TaskRun> = {}): TaskRun {
  return {
    id: "1d2c3b4a-5f6e-4d7c-8b9a-0f1e2d3c4b5a",
    scheduled_instant: "2026-12-10T06:00:00Z",
    started_at: "2026-12-10T06:00:01Z",
    finished_at: "2026-12-10T06:00:09Z",
    status: "succeeded",
    surfaced: false,
    credits_settled: "0",
    result_message_id: null,
    research_run_id: null,
    result_excerpt: null,
    failure_code: null,
    failure_reason: null,
    ...overrides,
  };
}

function refused(details: Record<string, unknown> | null, code = "invalid_scope"): ApiError {
  return new ApiError("refused", { kind: "http", status: 422, code, details, retryable: false });
}

describe("a task's refusals", () => {
  it("places each code at its field, in the form's own words", () => {
    expect(refusalOf(refused({ code: "monitoring_url_not_public", reason: "x" }))).toEqual({
      field: "url",
      words: "tasks.refusal.monitoring_url_not_public",
    });
    expect(refusalOf(refused({ code: "lead_exceeds_deadline" }))?.field).toBe("when");
    expect(refusalOf(refused({ code: "task_limit_reached" }))?.field).toBe("form");
    expect(refusalOf(refused(null, "not_entitled"))).toEqual({
      field: "form",
      words: "tasks.refusal.not_entitled",
    });
  });

  it("leaves anything else to the generic failure: an unknown code, no code, a dropped connection", () => {
    expect(refusalOf(refused({ code: "a_new_code" }))).toBeNull();
    expect(refusalOf(refused({ reason: "prose only" }))).toBeNull();
    expect(refusalOf(new ApiError("offline", { kind: "network", retryable: true }))).toBeNull();
    expect(refusalOf(new Error("no"))).toBeNull();
  });
});

describe("a run's outcome", () => {
  it("says what each kind found and where it is", () => {
    const message = "7a6b5c4d-3e2f-4a1b-9c8d-7e6f5a4b3c2d";
    expect(
      outcomeOf(en, "recurring_monitoring", run({ result_message_id: message })),
    ).toMatchObject({ words: "Found something new", tone: "success", messageId: message });
    expect(outcomeOf(en, "deadline_prep", run({ result_message_id: message })).words).toBe(
      "New material is ready",
    );
    expect(outcomeOf(en, "parallel_research", run({ result_message_id: message })).words).toBe(
      "The report is ready",
    );
    expect(
      outcomeOf(en, "parallel_research", run({ research_run_id: message, status: "succeeded" })),
    ).toMatchObject({ words: "Researching", researching: true });
    expect(
      outcomeOf(en, "recurring_monitoring", run({ result_excerpt: "Week 5 added" })),
    ).toMatchObject({ words: "Found something new", excerpt: "Week 5 added" });
  });

  it("tells a check that found nothing from one that could not check, never the other way", () => {
    expect(outcomeOf(en, "recurring_monitoring", run()).words).toBe("Checked, nothing new");
    expect(
      outcomeOf(en, "recurring_monitoring", run({ failure_code: "target_lost" })),
    ).toMatchObject({ words: "Couldn’t find what this task watches on the page", tone: "failure" });
    expect(
      outcomeOf(ar, "recurring_monitoring", run({ failure_code: "target_removed" })).words,
    ).toBe("لم تعد الصفحة موجودة");
    // A run recorded before the codes existed: its English reason is never shown, only that it failed.
    expect(
      outcomeOf(en, "recurring_monitoring", run({ failure_reason: "The page could not be read." })),
    ).toMatchObject({ words: "This run didn’t finish", tone: "failure" });
    expect(outcomeOf(en, "recurring_monitoring", run({ failure_code: "brand_new" })).words).toBe(
      "This run didn’t finish",
    );
    expect(
      outcomeOf(en, "deadline_prep", run({ status: "running", finished_at: null })).words,
    ).toBe("Running now");
  });

  it("says what a run cost only where the backend recorded a figure", () => {
    expect(costOf(en, run({ credits_settled: "0" }))).toBe("No charge");
    expect(costOf(en, run({ credits_settled: "0.4" }))).toBe("Cost 0.4 credits");
    expect(costOf(en, run({ credits_settled: "1" }))).toBe("Cost 1 credit");
    expect(costOf(ar, run({ credits_settled: "2" }))).toBe("التكلفة رصيدان");
    expect(costOf(en, run({ credits_settled: null }))).toBeNull();
  });
});

describe("a task's state", () => {
  it("never reads a state it does not know as running", () => {
    expect(taskStatusOf("active").words).toBe("tasks.status.active");
    expect(taskStatusOf("archived").words).toBe("tasks.status.paused");
  });
});
