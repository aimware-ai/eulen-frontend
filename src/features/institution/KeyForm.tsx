import { useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button, ButtonLink } from "../../components/button";
import { Input } from "../../components/input";
import { ApiError, useApiClient } from "../../lib/api";
import { useOnline } from "../../lib/network/online";
import { cue } from "../../lib/sound/sound";
import { redeemKey, type Redemption } from "../billing/api";
import { refusalOf, STALE_PLAN_CODES } from "../billing/failures";
import type { MessageId as BillingMessageId } from "../billing/messages";
import { CAPABILITIES_KEY, USAGE_KEY } from "../capabilities";
import { type Capabilities, fetchCapabilities } from "../capabilities/api";
import { useRouterAnchor } from "../chat/anchor";
import { forgetKey, normalizeKey } from "./key";
import type { KeyMessageId } from "./key-messages";
import { KeyI18n } from "./KeyI18n";
import "./key.css";

type MessageId = BillingMessageId | KeyMessageId;

/** The plan a key put the account on, as the backend reported it. */
export interface Activated {
  tier: string;
  institution: string;
  /** ISO 8601, or null where only the plan's read could say (and it did not). */
  paidThrough: string | null;
}

/** Refusals whose remedy is the account's plan, not the key: the key was not used (36-institution.md §4). */
const PLAN_CONFLICTS: ReadonlySet<string> = new Set(["already_subscribed", "seat_already_held"]);

interface Refused {
  message: string;
  /** The plan, not the key, is what refused it: say where to look. */
  planConflict: boolean;
}

export interface KeyFormProps {
  /** The key waiting in this browser, filled in at first. */
  initialKey?: string;
  /** The key was used. The form forgets any key waiting here before calling it. */
  onActivated: (activated: Activated) => void;
  /** `primary` on `/activate`, where it is the view's one action; `outline` among Plan and usage's. */
  submitVariant?: "primary" | "outline";
  /** Read before the button, in order: what activating means for the student (I7). */
  notice?: ReactNode;
  /** Beside the button: Not now. */
  secondary?: ReactNode;
  /** Whether a plan conflict links to Plan and usage (not when the form is on it). */
  linkToPlan?: boolean;
}

/**
 * Using an activation key (21-plans-usage-billing-architecture.md §11.4, 36-institution.md §6.3): the
 * field, tolerant of case, separators and either digit system and saying what it understood (I16); never
 * logged; never retried on an unknown outcome, which is settled by reading the plan instead.
 */
export function KeyForm(props: KeyFormProps) {
  return (
    <KeyI18n>
      <Form {...props} />
    </KeyI18n>
  );
}

function Form({
  initialKey = "",
  onActivated,
  submitVariant = "outline",
  notice,
  secondary,
  linkToPlan = false,
}: KeyFormProps) {
  const intl = useIntl();
  const t = (id: MessageId, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
  const client = useApiClient();
  const queryClient = useQueryClient();
  const online = useOnline();
  const renderLink = useRouterAnchor();
  const field = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState(initialKey);
  const [refused, setRefused] = useState<Refused | null>(null);
  const [busy, setBusy] = useState(false);
  // While rate-limited, Activate waits until the time the backend gave (22-plans-brief.md §5.5).
  const [waitingOut, setWaitingOut] = useState(false);
  const waitTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(waitTimer.current), []);
  // Whether an earlier attempt from this form went unanswered: only then can a seat already held be
  // that attempt's own success (doc 21 §11.4).
  const unanswered = useRef(false);

  const key = normalizeKey(typed);
  const readAs = key !== "" && key !== typed.trim() ? t("key.readAs", { key }) : null;

  const succeeded = (activated: Activated) => {
    unanswered.current = false;
    forgetKey();
    setTyped("");
    setRefused(null);
    void queryClient.invalidateQueries({ queryKey: CAPABILITIES_KEY });
    void queryClient.invalidateQueries({ queryKey: USAGE_KEY });
    onActivated(activated);
  };

  /** The account's institution plan now, if it differs from `before` (doc 21 §11.4); else null. */
  const activatedMeanwhile = async (
    before: Capabilities["account"] | undefined,
  ): Promise<Activated | null> => {
    const now = await queryClient.fetchQuery({
      queryKey: CAPABILITIES_KEY,
      queryFn: ({ signal }) => fetchCapabilities(client, signal),
      staleTime: 0,
    });
    const account = now.account;
    const changed =
      now.status === "institutional" &&
      account !== null &&
      account.payer === "institution" &&
      (before == null ||
        before.payer !== "institution" ||
        account.institution_name !== before.institution_name ||
        account.current_period_end !== before.current_period_end);
    return changed
      ? {
          tier: now.tier,
          institution: account.institution_name ?? "",
          paidThrough: account.current_period_end,
        }
      : null;
  };

  const refuse = (next: Refused) => {
    setRefused(next);
    cue("error");
    requestAnimationFrame(() => field.current?.focus());
  };

  const submit = async () => {
    if (busy) return;
    if (key === "") {
      refuse({ message: t("plan.key.empty"), planConflict: false });
      return;
    }
    setBusy(true);
    setRefused(null);
    // The baseline an unknown outcome is compared against: the plan before sending, read first if no
    // screen has read it yet. Without it, an account already on a seat could pass for a fresh success.
    let before: Capabilities["account"] | undefined;
    try {
      before = (
        await queryClient.ensureQueryData({
          queryKey: CAPABILITIES_KEY,
          queryFn: ({ signal }) => fetchCapabilities(client, signal),
        })
      ).account;
    } catch {
      before = undefined;
    }
    try {
      const redemption: Redemption = await redeemKey(client, key);
      succeeded({
        tier: redemption.tier,
        institution: redemption.institution_name,
        paidThrough: redemption.paid_through,
      });
    } catch (failure) {
      const unknownOutcome =
        failure instanceof ApiError && (failure.kind === "network" || failure.kind === "timeout");
      const maybeOurs =
        unknownOutcome ||
        (unanswered.current && failure instanceof ApiError && failure.code === "seat_already_held");
      // Whether the plan's read showed the key was not used: only then is "your key wasn't used" said.
      let notUsed = false;
      if (maybeOurs && before !== undefined) {
        try {
          const now = await activatedMeanwhile(before);
          if (now !== null) {
            succeeded(now);
            return;
          }
          notUsed = true;
        } catch {
          // The plan could not be read either: nothing is known about the key.
        }
      }
      const code = failure instanceof ApiError ? failure.code : null;
      if (code !== null && STALE_PLAN_CODES.has(code)) {
        void queryClient.invalidateQueries({ queryKey: CAPABILITIES_KEY });
      }
      if (failure instanceof ApiError && code === "rate_limited") {
        const minutes = Math.max(1, Math.ceil((failure.retryAfterMs ?? 60_000) / 60_000));
        refuse({ message: t("plan.key.rateLimited", { minutes }), planConflict: false });
        setWaitingOut(true);
        window.clearTimeout(waitTimer.current);
        waitTimer.current = window.setTimeout(
          () => setWaitingOut(false),
          failure.retryAfterMs ?? 60_000,
        );
      } else if (unknownOutcome) {
        unanswered.current = true;
        refuse({
          message: t(notUsed ? "plan.key.cantConnect" : "plans.cantConnect"),
          planConflict: false,
        });
      } else {
        refuse({
          message: refusalOf(failure, intl).message,
          planConflict: code !== null && PLAN_CONFLICTS.has(code),
        });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="eulen-key-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <Input
        ref={field}
        label={t("plan.key.label")}
        description={readAs ?? t("plan.key.hint")}
        value={typed}
        onValueChange={(value) => setTyped(value)}
        dir="ltr"
        name="activation-key"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        autoCapitalize="characters"
        {...(refused === null ? {} : { error: refused.message })}
      />
      {refused?.planConflict === true && linkToPlan ? (
        <ButtonLink href="/plan" render={renderLink} variant="outline" size="sm">
          {t("key.seePlan")}
        </ButtonLink>
      ) : null}
      {notice}
      {online ? null : <p className="eulen-key-note">{t("key.offline")}</p>}
      <div className="eulen-key-actions">
        <Button
          type="submit"
          variant={submitVariant}
          disabled={!online || waitingOut}
          loading={busy}
          loadingLabel={t("plan.key.activating")}
        >
          {t("plan.key.activate")}
        </Button>
        {secondary}
      </div>
    </form>
  );
}
