import type { IntlShape } from "react-intl";
import { z } from "../../lib/api/zod";
import { isolate } from "../../lib/i18n/isolate";
import { formatMoney } from "../../lib/i18n/money";
import type { AppNotification } from "./api";
import type { MessageId } from "./messages";

/**
 * What a notification says and where it leads (27-notifications.md §5): its facts, from the backend,
 * turned into the interface's words. Each category's payload is checked before it is read; a category
 * this app does not know, or facts it cannot read, give `null`, and the row is left out (N5).
 */

/** Where a notification leads, when that place exists in the app (N4). */
export type Destination =
  | { kind: "thread"; threadId: string }
  | { kind: "plan" }
  | { kind: "council"; sessionId: string }
  | { kind: "task"; taskId: string }
  | { kind: "dashboard" }
  | { kind: "review" };

export interface NotificationContent {
  title: string;
  /** The line under the title: one sentence, or two when a task also paused. */
  body: string;
  destination: Destination | null;
}

const isoDate = z.iso.date();

const taskSchema = z.object({
  task: z.string(),
  /**
   * The task, for its page when the result has no conversation (30-council-and-tasks.md §7.2). Read
   * leniently: a malformed one loses the link, never the notification.
   */
  task_id: z.string().optional(),
  result_ref: z.string().nullable().optional(),
  degraded: z.boolean().optional(),
  paused: z.boolean().optional(),
});
const recapSchema = z.object({ week_start: isoDate });
const councilSchema = z.object({ council_session_id: z.uuid() });
const streakSchema = z.object({ days: z.number().int().positive() });
const reminderSchema = z.object({ cards_due: z.number().int().nonnegative() });
const usageSchema = z.object({
  pool: z.enum(["general", "web_search"]),
  reset: z.boolean(),
});
const billingSchema = z.object({
  seat_ends_on: isoDate,
  institution: z.string(),
  charge: z.boolean(),
  amount: z.string().optional(),
  currency: z.string().optional(),
});

/**
 * A calendar date the backend states as `YYYY-MM-DD` (already the student's own day), in the
 * interface's words: read at noon UTC and written in UTC, so no time zone can move it to another day.
 */
function dayText(intl: IntlShape, iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  return intl.formatDate(new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1, 12)), {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

type Format = (id: MessageId, values?: Record<string, string | number>) => string;

function describeTask(
  format: Format,
  payload: z.output<typeof taskSchema>,
  threadId: string | null,
): NotificationContent {
  const values = { task: isolate(payload.task) };
  // The result's conversation when it has one; else the task's page, where the reason and Resume are.
  const destination: Destination | null =
    threadId !== null
      ? { kind: "thread", threadId }
      : z.uuid().safeParse(payload.task_id).success && payload.task_id !== undefined
        ? { kind: "task", taskId: payload.task_id }
        : null;
  // As the email (`services/copy.py`, `_task`): a result is the news when there is one; otherwise a
  // run that could not finish; otherwise the pause. A pause that came with either is said after it.
  if (payload.result_ref !== null && payload.result_ref !== undefined) {
    return {
      title: format("notifications.task.result.title"),
      body: paused(format, format("notifications.task.result.body", values), payload.paused),
      destination,
    };
  }
  if (payload.degraded === true) {
    return {
      title: format("notifications.task.incomplete.title"),
      body: paused(format, format("notifications.task.incomplete.body", values), payload.paused),
      destination,
    };
  }
  return {
    title: format("notifications.task.paused.title"),
    body: format("notifications.task.paused.body", values),
    destination,
  };
}

function paused(format: Format, first: string, isPaused: boolean | undefined): string {
  return isPaused === true ? `${first} ${format("notifications.task.nowPaused")}` : first;
}

/** The notification's words and destination, or `null` for a category or facts this app cannot read. */
export function describe(
  notification: Pick<AppNotification, "category" | "payload" | "thread_id">,
  intl: IntlShape,
): NotificationContent | null {
  const format: Format = (id, values) => intl.formatMessage({ id }, values);
  const { payload } = notification;
  switch (notification.category) {
    case "agent_task_result": {
      const parsed = taskSchema.safeParse(payload);
      return parsed.success ? describeTask(format, parsed.data, notification.thread_id) : null;
    }
    case "council_ready": {
      // The session's thread, where its answer is (D40, 27-notifications.md §5). One sent before
      // Council was a Chat mode names only the session: its old address leads to its thread, or to a
      // new chat for a session that has none. A payload without either still says it.
      const parsed = councilSchema.safeParse(payload);
      let destination: Destination | null = null;
      if (notification.thread_id !== null) {
        destination = { kind: "thread", threadId: notification.thread_id };
      } else if (parsed.success) {
        destination = { kind: "council", sessionId: parsed.data.council_session_id };
      }
      return {
        title: format("notifications.council.title"),
        body: format("notifications.council.body"),
        destination,
      };
    }
    case "weekly_recap": {
      const parsed = recapSchema.safeParse(payload);
      if (!parsed.success) return null;
      return {
        title: format("notifications.recap.title"),
        body: format("notifications.recap.body", { date: dayText(intl, parsed.data.week_start) }),
        // The recap and the streak live on the Dashboard (33-dashboard.md §6.6, N4 amended).
        destination: { kind: "dashboard" },
      };
    }
    case "streak_milestone": {
      const parsed = streakSchema.safeParse(payload);
      if (!parsed.success) return null;
      return {
        title: format("notifications.streak.title", { days: parsed.data.days }),
        body: format("notifications.streak.body", { days: parsed.data.days }),
        // The recap and the streak live on the Dashboard (33-dashboard.md §6.6, N4 amended).
        destination: { kind: "dashboard" },
      };
    }
    case "study_reminder": {
      const parsed = reminderSchema.safeParse(payload);
      if (!parsed.success) return null;
      const cards = parsed.data.cards_due;
      const body = format("notifications.reminder.body");
      return {
        title: format("notifications.reminder.title"),
        body: cards === 0 ? body : `${body} ${format("notifications.reminder.cards", { cards })}`,
        // With nothing waiting, what to study is the student's to choose: it leads nowhere.
        destination: cards === 0 ? null : { kind: "review" },
      };
    }
    case "usage_window": {
      const parsed = usageSchema.safeParse(payload);
      if (!parsed.success) return null;
      const state = parsed.data.reset ? "refilled" : "approaching";
      return {
        title: format(`notifications.usage.${parsed.data.pool}.${state}.title`),
        body: format(`notifications.usage.${parsed.data.pool}.${state}.body`),
        destination: { kind: "plan" },
      };
    }
    case "billing": {
      const parsed = billingSchema.safeParse(payload);
      if (!parsed.success) return null;
      const { seat_ends_on, institution, charge, amount, currency } = parsed.data;
      const date = dayText(intl, seat_ends_on);
      const values = { institution: isolate(institution), date };
      let body: string;
      if (charge) {
        if (amount === undefined || currency === undefined) return null;
        const price = formatMoney(intl, amount, currency);
        body = format("notifications.billing.charge", { ...values, price });
      } else {
        body = format("notifications.billing.pause", values);
      }
      return {
        title: format("notifications.billing.title", { date }),
        body,
        destination: { kind: "plan" },
      };
    }
    default:
      return null;
  }
}

/** Router options for a destination. */
export function linkTo(
  destination: Destination,
):
  | { to: "/chat/$threadId"; params: { threadId: string } }
  | { to: "/council/$sessionId"; params: { sessionId: string } }
  | { to: "/tasks/$taskId"; params: { taskId: string } }
  | { to: "/dashboard" }
  | { to: "/cards/review" }
  | { to: "/plan" } {
  switch (destination.kind) {
    case "thread":
      return { to: "/chat/$threadId", params: { threadId: destination.threadId } };
    case "council":
      return { to: "/council/$sessionId", params: { sessionId: destination.sessionId } };
    case "task":
      return { to: "/tasks/$taskId", params: { taskId: destination.taskId } };
    case "dashboard":
      return { to: "/dashboard" };
    case "review":
      return { to: "/cards/review" };
    default:
      return { to: "/plan" };
  }
}

/** A destination's address, for a link's `href`. */
export function hrefOf(destination: Destination): string {
  switch (destination.kind) {
    case "thread":
      return `/chat/${encodeURIComponent(destination.threadId)}`;
    case "council":
      return `/council/${encodeURIComponent(destination.sessionId)}`;
    case "task":
      return `/tasks/${encodeURIComponent(destination.taskId)}`;
    case "dashboard":
      return "/dashboard";
    case "review":
      return "/cards/review";
    default:
      return "/plan";
  }
}

/**
 * Whether an arrival is news to this tab (27-notifications.md §7): the stream sends what it holds when a
 * tab connects, so a notification created before the newest one this tab already knew is only
 * refreshed. Both instants are the server's, so no clock on the device is compared with it.
 */
export function isNews(createdAt: string, knownNewest: string | null): boolean {
  return knownNewest === null || Date.parse(createdAt) > Date.parse(knownNewest);
}

/** The rows of a newest-first list that are news to this tab, oldest first, so they are said in order. */
export function newsSince<Row extends Pick<AppNotification, "created_at">>(
  rows: readonly Row[],
  knownNewest: string | null,
): Row[] {
  return rows.filter((row) => isNews(row.created_at, knownNewest)).toReversed();
}
