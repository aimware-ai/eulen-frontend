import type { RecordEntry } from "../components/record";
import type { AdminMessageId } from "../lib/messages";
import { type Account, type Picture, type Standing, TIERS } from "../lib/schemas";
import type { Translate } from "../lib/t";

/** Plan changes whose own entry (a grant, its end) already says them. */
const SAID_BY_GRANTS = new Set(["granted", "grant_revoked", "grant_expired"]);

const PLAN_SENTENCES: Readonly<Record<string, AdminMessageId>> = {
  checkout: "record.plan.checkout",
  renewal: "record.plan.renewal",
  upgrade: "record.plan.upgrade",
  downgrade: "record.plan.downgrade",
  payment_failed: "record.plan.payment_failed",
  cancelled: "record.plan.cancelled",
  seat_redeemed: "record.plan.seat_redeemed",
  seat_lapsed: "record.plan.seat_lapsed",
  seat_resumed: "record.plan.seat_resumed",
  seat_fallback: "record.plan.seat_fallback",
};

const STANDING_SENTENCES: Readonly<Record<string, AdminMessageId>> = {
  suspended: "record.standing.suspended",
  closed: "record.standing.closed",
  reopened: "record.standing.reopened",
};

const PICTURE_SENTENCES: Readonly<Record<string, AdminMessageId>> = {
  removed: "record.picture.removed",
  suspended: "record.picture.suspended",
  restored: "record.picture.restored",
};

function planName(t: Translate, value: string): string {
  const tier = TIERS.find((known) => known === value);
  return tier === undefined ? value : t(`tier.${tier}`);
}

/** Everything on record about an account, from each place the API keeps it, as sentences. */
export function accountHistory(
  t: Translate,
  day: (at: string) => string,
  { account, plan_history, grants, renewal_stops }: Account,
  standing: Standing | undefined,
  picture: Picture | undefined,
): RecordEntry[] {
  const entries: RecordEntry[] = [
    { id: "opened", at: account.created_at, text: t("record.opened") },
  ];
  plan_history.forEach((change, index) => {
    if (SAID_BY_GRANTS.has(change.reason)) return;
    entries.push({
      id: `plan-${index}`,
      at: change.at,
      text: t(PLAN_SENTENCES[change.reason] ?? "record.plan.other", {
        plan: planName(t, change.to_tier),
      }),
    });
  });
  for (const grant of grants) {
    const plan = t(`tier.${grant.tier}`);
    entries.push({
      id: `${grant.grant_id}-given`,
      at: grant.granted_at,
      text:
        grant.expires_at === null
          ? t("record.grant.open", { who: grant.granted_by, plan })
          : t("record.grant.until", { who: grant.granted_by, plan, day: day(grant.expires_at) }),
      reason: grant.reason,
    });
    if (grant.ended_at === null) continue;
    entries.push({
      id: `${grant.grant_id}-ended`,
      at: grant.ended_at,
      text:
        grant.end_cause === "revoked"
          ? t("record.grant.revoked", { who: grant.ended_by ?? "", plan })
          : t(grant.end_cause === "expired" ? "record.grant.expired" : "record.grant.replaced", {
              plan,
            }),
      reason: grant.end_reason,
    });
  }
  for (const stop of renewal_stops) {
    entries.push({
      id: stop.stop_id,
      at: stop.stopped_at,
      text: t("record.renewalStopped", { who: stop.stopped_by }),
      reason: stop.reason,
    });
  }
  standing?.history.forEach((act, index) => {
    const sentence = STANDING_SENTENCES[act.action];
    if (sentence === undefined) return;
    const told =
      act.reason_en === null ? null : t("record.standing.told", { words: act.reason_en });
    entries.push({
      id: `standing-${index}`,
      at: act.at,
      text: t(sentence, { who: act.operator, emailed: act.emailed_at === null ? "no" : "yes" }),
      reason: told === null ? act.evidence : `${act.evidence}\n${told}`,
    });
  });
  picture?.history.forEach((act, index) => {
    const sentence = PICTURE_SENTENCES[act.action];
    if (sentence === undefined) return;
    entries.push({
      id: `picture-${index}`,
      at: act.at,
      text: t(sentence, { who: act.operator }),
      reason: act.evidence,
    });
  });
  if (account.deleted_at !== null) {
    entries.push({ id: "deleted", at: account.deleted_at, text: t("record.deleted") });
  }
  return entries;
}
