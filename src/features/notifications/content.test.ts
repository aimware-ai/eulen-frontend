import { createIntl, createIntlCache } from "react-intl";
import { describe as suite, expect, it } from "vitest";
import { LOCALES, type Locale } from "../../lib/i18n/locales";
import { MESSAGES } from "../../lib/i18n/messages";
import type { AppNotification } from "./api";
import { describe, hrefOf, isNews, linkTo, newsSince } from "./content";
import { NOTIFICATION_MESSAGES } from "./messages";

const cache = createIntlCache();

function intlFor(locale: Locale) {
  return createIntl(
    {
      locale: LOCALES[locale].intlLocale,
      messages: { ...MESSAGES[locale], ...NOTIFICATION_MESSAGES[locale] },
    },
    cache,
  );
}

const THREAD = "5b3c2d1e-0f9a-4b8c-9d7e-6f5a4b3c2d1e";
const SESSION = "7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f";
const FSI = String.fromCodePoint(0x2068);
const PDI = String.fromCodePoint(0x2069);

function row(
  category: string,
  payload: Record<string, unknown>,
  threadId: string | null = null,
): Pick<AppNotification, "category" | "payload" | "thread_id"> {
  return { category, payload, thread_id: threadId };
}

suite("what a notification says", () => {
  const en = intlFor("en");
  const ar = intlFor("ar");

  it("says a task's result and leads to its thread", () => {
    const content = describe(
      row(
        "agent_task_result",
        { task: "Weekly reading", result_ref: "m-1", degraded: false },
        THREAD,
      ),
      en,
    );
    expect(content).toEqual({
      title: "Your task has a new result",
      body: `Your task “${FSI}Weekly reading${PDI}” has finished and has something for you.`,
      destination: { kind: "thread", threadId: THREAD },
    });
  });

  it("says a run that could not finish, and that it paused", () => {
    const content = describe(
      row("agent_task_result", { task: "Prep", result_ref: null, degraded: true, paused: true }),
      en,
    );
    expect(content?.title).toBe("Your task couldn’t finish its latest run");
    expect(content?.body).toContain("so I can’t tell you whether anything has changed.");
    expect(content?.body).toMatch(/I’ve paused it, so it won’t run again until you resume it\.$/u);
    expect(content?.destination).toBeNull();
  });

  it("says a study reminder as the email does, and leads to what is due", () => {
    expect(describe(row("study_reminder", { cards_due: 12 }), en)).toEqual({
      title: "Time to study",
      body: "This is the study time you asked me to remind you of. You have 12 cards due for review.",
      destination: { kind: "review" },
    });
    expect(describe(row("study_reminder", { cards_due: 2 }), ar)?.body).toBe(
      "هذا وقت الدراسة الذي طلبت مني تذكيرك به. لديك بطاقتان حان وقت مراجعتهما.",
    );
    // Nothing waiting: the line alone, and nowhere to lead.
    expect(describe(row("study_reminder", { cards_due: 0 }), en)).toMatchObject({
      body: "This is the study time you asked me to remind you of.",
      destination: null,
    });
    expect(describe(row("study_reminder", {}), en)).toBeNull();
    expect(hrefOf({ kind: "review" })).toBe("/cards/review");
    expect(linkTo({ kind: "review" })).toEqual({ to: "/cards/review" });
  });

  it("says a pause alone once", () => {
    const content = describe(
      row("agent_task_result", { task: "Prep", result_ref: null, degraded: false, paused: true }),
      en,
    );
    expect(content?.title).toBe("Your task is paused");
    expect(content?.body).toBe(
      `Your task “${FSI}Prep${PDI}” is paused, so it won’t run again until you resume it.`,
    );
  });

  it("leads a degraded or paused task without a conversation to the task's page", () => {
    const task = "6c1f0f0e-2b8a-4d0c-9a4f-2f6d3c1b9e70";
    const content = describe(
      row("agent_task_result", {
        task: "Prep",
        task_id: task,
        result_ref: null,
        degraded: true,
        paused: true,
      }),
      en,
    );
    expect(content?.destination).toEqual({ kind: "task", taskId: task });
  });

  it("leads Council to its thread, and the recap and a streak to the Dashboard", () => {
    expect(
      describe(row("council_ready", { council_session_id: SESSION }, THREAD), en)?.destination,
    ).toEqual({ kind: "thread", threadId: THREAD });
    // Sent before Council was a Chat mode: its old address, which leads to the session's thread.
    expect(describe(row("council_ready", { council_session_id: THREAD }), en)).toEqual({
      title: "Your Council session is ready",
      body: "Your Council session has finished, and its answer is ready for you to read.",
      destination: { kind: "council", sessionId: THREAD },
    });
    expect(describe(row("council_ready", {}), en)?.destination).toBeNull();
    const recap = describe(row("weekly_recap", { recap_id: THREAD, week_start: "2026-11-30" }), en);
    expect(recap?.body).toBe("Your recap for the week of November 30, 2026 is ready.");
    expect(recap?.destination).toEqual({ kind: "dashboard" });
    expect(describe(row("streak_milestone", { days: 7 }), en)?.destination).toEqual({
      kind: "dashboard",
    });
  });

  it("counts a streak in both languages' plural forms", () => {
    expect(describe(row("streak_milestone", { days: 7 }), en)?.title).toBe("7 days in a row");
    expect(describe(row("streak_milestone", { days: 7 }), ar)?.title).toBe("٧ أيام على التوالي");
    expect(describe(row("streak_milestone", { days: 30 }), ar)?.title).toBe("٣٠ يومًا على التوالي");
    expect(describe(row("streak_milestone", { days: 100 }), ar)?.title).toBe("١٠٠ يوم على التوالي");
    expect(describe(row("streak_milestone", { days: 30 }), ar)?.body).toBe(
      "درست معي كل يوم طوال آخر ٣٠ يومًا.",
    );
  });

  it("says each pool approaching and refilled, and leads to the plan", () => {
    const approaching = describe(
      row("usage_window", { pool: "general", window: "5h", reset: false, windows: ["5h"] }),
      en,
    );
    expect(approaching?.title).toBe("You’re close to the end of your messages");
    expect(approaching?.destination).toEqual({ kind: "plan" });
    const refilled = describe(
      row("usage_window", { pool: "web_search", window: "5d", reset: true, windows: ["5d"] }),
      ar,
    );
    expect(refilled?.title).toBe("تجددت عمليات البحث في الويب");
  });

  it("says a seat ending, with the charge or the pause", () => {
    const charge = describe(
      row("billing", {
        seat_ends_on: "2026-12-16",
        institution: "Kingsbridge University",
        charge: true,
        amount: "19.00",
        currency: "USD",
      }),
      en,
    );
    expect(charge?.title).toBe("Your seat ends on December 16, 2026");
    expect(charge?.body).toBe(
      `Your seat through ${FSI}Kingsbridge University${PDI} ends on December 16, 2026. If it isn’t renewed, I’ll charge your saved card $19.00 a month from then, so you keep your plan.`,
    );
    expect(charge?.destination).toEqual({ kind: "plan" });
    const pause = describe(
      row("billing", { seat_ends_on: "2026-12-16", institution: "جامعة", charge: false }),
      ar,
    );
    expect(pause?.body).toContain("تتوقف خطتك مؤقتًا");
    expect(pause?.title).toBe("ينتهي اشتراكك في ١٦ ديسمبر ٢٠٢٦");
  });

  it("leaves out a category it does not know, and facts it cannot read", () => {
    expect(describe(row("exam_reminder", {}), en)).toBeNull();
    expect(describe(row("streak_milestone", { days: "seven" }), en)).toBeNull();
    expect(
      describe(row("billing", { seat_ends_on: "2026-12-16", institution: "X", charge: true }), en),
    ).toBeNull();
  });
});

suite("destinations", () => {
  it("names the thread or the plan", () => {
    expect(hrefOf({ kind: "thread", threadId: THREAD })).toBe(`/chat/${THREAD}`);
    expect(hrefOf({ kind: "plan" })).toBe("/plan");
    expect(linkTo({ kind: "thread", threadId: THREAD })).toEqual({
      to: "/chat/$threadId",
      params: { threadId: THREAD },
    });
    expect(linkTo({ kind: "plan" })).toEqual({ to: "/plan" });
    expect(hrefOf({ kind: "dashboard" })).toBe("/dashboard");
    expect(linkTo({ kind: "dashboard" })).toEqual({ to: "/dashboard" });
  });
});

suite("isNews", () => {
  it("is news only when newer than what the tab knew", () => {
    expect(isNews("2026-12-09T10:00:00Z", null)).toBe(true);
    expect(isNews("2026-12-09T10:00:01Z", "2026-12-09T10:00:00Z")).toBe(true);
    expect(isNews("2026-12-09T10:00:00Z", "2026-12-09T10:00:00Z")).toBe(false);
    expect(isNews("2026-12-09T09:00:00+00:00", "2026-12-09T10:00:00Z")).toBe(false);
  });
});

suite("newsSince", () => {
  it("gives what is newer than the tab knew, oldest first", () => {
    const rows = [
      { id: "c", created_at: "2026-12-09T10:06:00Z" },
      { id: "b", created_at: "2026-12-09T10:05:00Z" },
      { id: "a", created_at: "2026-12-09T10:00:00Z" },
    ];
    expect(newsSince(rows, "2026-12-09T10:00:00Z").map((item) => item.id)).toEqual(["b", "c"]);
    expect(newsSince(rows, "2026-12-09T10:06:00Z")).toEqual([]);
  });
});

suite("catalog", () => {
  it("has every word in both languages", () => {
    expect(Object.keys(NOTIFICATION_MESSAGES.ar).toSorted()).toEqual(
      Object.keys(NOTIFICATION_MESSAGES.en).toSorted(),
    );
  });
});
