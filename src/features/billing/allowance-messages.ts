import type { Locale } from "../../lib/i18n/locales";

/**
 * The allowance's words (22-plans brief §4.2), shared by Plan and usage and the Dashboard so both say a
 * pool and its windows the same way (33-dashboard.md D5). Data only, so either page's catalog can take
 * them without drawing the other page's code.
 */
const en = {
  "plan.allowance": "Allowance",
  "plan.pool.general": "Messages",
  "plan.pool.webSearch": "Web searches",
  "plan.window.hours": "{hours, plural, one {Last hour} other {Last # hours}}",
  "plan.window.days": "{days, plural, one {Last day} other {Last # days}}",
};

export type AllowanceMessageId = keyof typeof en;

const ar: Record<AllowanceMessageId, string> = {
  "plan.allowance": "الرصيد",
  "plan.pool.general": "الرسائل",
  "plan.pool.webSearch": "عمليات البحث على الويب",
  "plan.window.hours":
    "{hours, plural, one {آخر ساعة} two {آخر ساعتين} few {آخر # ساعات} many {آخر # ساعة} other {آخر # ساعة}}",
  "plan.window.days":
    "{days, plural, one {آخر يوم} two {آخر يومين} few {آخر # أيام} many {آخر # يومًا} other {آخر # يوم}}",
};

export const ALLOWANCE_MESSAGES: Record<Locale, Record<AllowanceMessageId, string>> = { en, ar };
