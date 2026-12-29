import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type ReactNode, type RefObject, useRef, useState } from "react";
import { Button, LinkButton } from "../../../src/components/button";
import { Chip } from "../../../src/components/chip";
import { DatePicker } from "../../../src/components/date-picker";
import { Textarea } from "../../../src/components/textarea";
import { useRouterAnchor } from "../../../src/features/chat/anchor";
import { cssVariables } from "../../../src/lib/layout/css-variables";
import { cue } from "../../../src/lib/sound/sound";
import { ActForm, Clause, Failure, failureText } from "../components/act-form";
import { useAnnounce } from "../components/announce";
import { Record } from "../components/record";
import { Loading, Problem } from "../components/states";
import { Truth } from "../components/truth";
import { endOfDay, monthsFromToday, tomorrow, useDates } from "../lib/dates";
import type { AdminMessageId } from "../lib/messages";
import {
  accountQuery,
  changePicture,
  endGrant,
  givePlan,
  pictureQuery,
  reopen,
  shutOut,
  standingQuery,
  stopRenewal,
} from "../lib/queries";
import type { Account, Budget, PaidTier, Picture, Standing } from "../lib/schemas";
import { type Translate, useT } from "../lib/t";
import { accountHistory } from "./history";
import { PlanLine } from "./PlanLine";
import "./account-page.css";

type Act =
  | { kind: "give"; tier: PaidTier }
  | { kind: "endGrant" | "stopRenewal" | "suspend" | "close" | "reopen" }
  | { kind: "picture"; act: "remove" | "suspend" | "restore" };

const LENGTHS = [
  { id: "open", label: "give.open" },
  { id: "1", label: "give.month" },
  { id: "3", label: "give.months3" },
  { id: "12", label: "give.year" },
  { id: "date", label: "give.date" },
] as const satisfies readonly { id: string; label: AdminMessageId }[];
type Length = (typeof LENGTHS)[number]["id"];

type Sentence = RefObject<HTMLHeadingElement | null>;
type StandingAct = Standing["history"][number];
/** What came of an email sent again: it went, nobody can say so, or there was no longer one to send. */
type Resent = "sent" | "unsent" | "changed";

export function AccountPage({ userId }: { userId: string }) {
  const overview = useQuery(accountQuery(userId));
  if (overview.data !== undefined) {
    // Another account is another page: nothing half-written on one follows to the next.
    return <AccountView key={userId} userId={userId} data={overview.data} />;
  }
  if (overview.isError) {
    return <Problem error={overview.error} onRetry={() => void overview.refetch()} />;
  }
  return <Loading label="account.loading" />;
}

/** The plan, as one sentence. */
function planSentence(t: Translate, day: (at: string) => string, { plan, grant }: Account): string {
  const name = t(`tier.${plan.tier}`);
  if (plan.tier === "idle") return t("plan.idle");
  if (plan.status === "paused") return t("plan.paused", { plan: name });
  if (grant !== null) {
    return grant.expires_at === null
      ? t("plan.free.open", { plan: name })
      : t("plan.free.until", { plan: name, day: day(grant.expires_at) });
  }
  if (plan.payer === "institution") {
    return t("plan.seat", { plan: name, institution: plan.institution_name ?? "" });
  }
  if (plan.status === "past_due") return t("plan.pastDue", { plan: name });
  if (plan.current_period_end === null) return t("plan.card", { plan: name });
  return t(plan.ends_at_period_end ? "plan.card.ends" : "plan.card.renews", {
    plan: name,
    day: day(plan.current_period_end),
  });
}

function AccountView({ userId, data }: { userId: string; data: Account }) {
  const t = useT();
  const dates = useDates();
  const queryClient = useQueryClient();
  const announce = useAnnounce();
  const renderLink = useRouterAnchor();
  const standing = useQuery(standingQuery(userId)).data;
  const picture = useQuery({ ...pictureQuery(userId), enabled: data.account.deleted_at === null });
  const [act, setAct] = useState<Act | null>(null);
  const [length, setLength] = useState<Length>("open");
  const [date, setDate] = useState<string | null>(null);
  const [dateMissing, setDateMissing] = useState(false);
  const answer = useRef<HTMLHeadingElement>(null);
  // The day the page was opened on is today: the line does not creep while someone reads it.
  const [opened] = useState(() => new Date());
  // A change just made is later than the page: today moves up to it.
  const latest = data.plan_history[0]?.at;
  const now =
    latest !== undefined && Date.parse(latest) > opened.getTime() ? new Date(latest) : opened;

  const { account, plan, grant } = data;
  const name = account.display_name ?? account.email;
  const deleted = account.deleted_at !== null;
  const out = deleted || account.closed_at !== null || account.suspended_at !== null;
  const canGive = !deleted && (plan.payer === "none" || plan.payer === "grant");

  const until =
    length === "open" || (length === "date" && date === null)
      ? null
      : endOfDay(length === "date" ? (date ?? "") : monthsFromToday(Number(length)));

  /** An act is over: said to those who cannot see it, and the keyboard goes to the sentence it changed. */
  function close(done: boolean, said?: string, sentenceRef: Sentence = answer) {
    setAct(null);
    if (!done) return;
    if (said !== undefined) announce(said);
    requestAnimationFrame(() => sentenceRef.current?.focus());
  }

  const storePlan = (next: Account) => {
    queryClient.setQueryData(accountQuery(userId).queryKey, next);
  };
  const storeStanding = (next: Standing) => {
    queryClient.setQueryData(standingQuery(userId).queryKey, next);
    // The account's own card says where it stands too, and closing it stops a paid plan renewing.
    return queryClient.invalidateQueries({ queryKey: accountQuery(userId).queryKey });
  };

  /** Tries the last act's email once more, which is the same act sent again. */
  async function sendEmailAgain(shown: StandingAct): Promise<Resent> {
    // Read first: after a colleague has let them back in, the same act would shut them out again.
    const { history } = await queryClient.fetchQuery({ ...standingQuery(userId), staleTime: 0 });
    const [last] = history;
    if (last === undefined || last.at !== shown.at) {
      void queryClient.invalidateQueries({ queryKey: accountQuery(userId).queryKey });
      return "changed";
    }
    if (last.emailed_at !== null) return "sent";
    const { action, evidence } = last;
    const reason = { en: last.reason_en ?? "", ar: last.reason_ar ?? "" };
    const { emailed, account: next } = await (
      action === "reopened"
        ? reopen(userId, evidence)
        : shutOut(userId, action === "closed" ? "close" : "suspend", { evidence, reason })
    ).catch((error: unknown) => {
      void queryClient.invalidateQueries({ queryKey: ["account", userId] });
      throw error;
    });
    await storeStanding(next);
    return emailed ? "sent" : "unsent";
  }

  function open(next: Act) {
    setLength("open");
    setDate(null);
    setDateMissing(false);
    setAct(next);
  }

  const draft = act?.kind === "give" ? { tier: act.tier, until } : null;

  return (
    <div className="admin-account">
      <header className="admin-account-head">
        <h1 className="admin-account-name" tabIndex={-1}>
          <bdi>{name}</bdi>
        </h1>
        <p className="admin-account-facts">
          {t("account.facts", {
            email: account.email,
            day: dates.day(account.created_at),
            named: account.display_name === null ? "no" : "yes",
            confirmed: account.email_verified_at === null ? "no" : "yes",
            language: account.preferred_language === "ar" ? "ar" : "en",
          })}
        </p>
      </header>

      <section className="admin-account-plan" aria-labelledby="admin-plan-now">
        <h2 id="admin-plan-now" ref={answer} className="admin-account-answer" tabIndex={-1}>
          {deleted
            ? t("plan.deleted", { day: dates.day(account.deleted_at ?? "") })
            : planSentence(t, dates.day, data)}
        </h2>
        <PlanLine
          account={data}
          now={now}
          draft={draft}
          asleep={out}
          onOffer={
            canGive
              ? (tier) => {
                  if (act?.kind === "give") setAct({ kind: "give", tier });
                  else open({ kind: "give", tier });
                }
              : null
          }
        />
        {deleted ? null : (
          <PlanActs
            data={data}
            onAct={open}
            writing={
              act?.kind === "give" ? (
                <ActForm
                  title={t("give.title", { plan: t(`tier.${act.tier}`), name })}
                  note={
                    grant === null
                      ? t("give.note")
                      : t("give.noteReplace", { plan: t(`tier.${grant.tier}`) })
                  }
                  submitLabel={t("give.submit", { plan: t(`tier.${act.tier}`) })}
                  pendingLabel={t("give.pending")}
                  check={() => {
                    const missing = length === "date" && date === null;
                    setDateMissing(missing);
                    return !missing;
                  }}
                  act={async (evidence) => {
                    const { account: next } = await givePlan(userId, {
                      tier: act.tier,
                      expires_at: until?.toISOString() ?? null,
                      evidence,
                    });
                    storePlan(next);
                  }}
                  onClose={(done) =>
                    close(done, t("give.done", { plan: t(`tier.${act.tier}`), name }))
                  }
                >
                  <Clause word={t("give.lasting")}>
                    {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a row of chips, not a form's own fieldset. */}
                    <div className="admin-choices" role="group" aria-label={t("give.lastingLabel")}>
                      {LENGTHS.map(({ id, label }) => (
                        <Chip
                          key={id}
                          size="lg"
                          variant="outline"
                          selected={length === id}
                          onClick={() => {
                            setLength(id);
                            setDateMissing(false);
                          }}
                        >
                          {t(label)}
                        </Chip>
                      ))}
                    </div>
                    {length === "date" ? (
                      <DatePicker
                        aria-label={t("give.dateLabel")}
                        value={date}
                        min={tomorrow()}
                        onValueChange={(next) => {
                          setDate(next);
                          setDateMissing(false);
                        }}
                        required
                        {...(dateMissing ? { error: t("give.dateMissing") } : {})}
                      />
                    ) : null}
                  </Clause>
                </ActForm>
              ) : act?.kind === "endGrant" ? (
                <ActForm
                  title={t("endGrant.title", { plan: t(`tier.${plan.tier}`), name })}
                  note={t("endGrant.note")}
                  submitLabel={t("endGrant.submit")}
                  pendingLabel={t("endGrant.pending")}
                  destructive
                  act={async (evidence) => {
                    storePlan((await endGrant(userId, evidence)).account);
                  }}
                  onClose={(done) => close(done, t("endGrant.done", { name }))}
                />
              ) : act?.kind === "stopRenewal" ? (
                <ActForm
                  title={t("stopRenewal.title", { name })}
                  note={
                    plan.current_period_end === null
                      ? t("stopRenewal.note")
                      : t("stopRenewal.noteUntil", {
                          plan: t(`tier.${plan.tier}`),
                          day: dates.day(plan.current_period_end),
                        })
                  }
                  submitLabel={t("stopRenewal.submit")}
                  pendingLabel={t("stopRenewal.pending")}
                  destructive
                  act={async (evidence) => {
                    storePlan((await stopRenewal(userId, evidence)).account);
                  }}
                  onClose={(done) => close(done, t("stopRenewal.done", { name }))}
                />
              ) : null
            }
            seat={
              plan.institution_id === null ? null : (
                <LinkButton
                  href={`/institutions/${encodeURIComponent(plan.institution_id)}`}
                  render={renderLink}
                >
                  {t("plan.seat.open", { institution: plan.institution_name ?? "" })}
                </LinkButton>
              )
            }
          />
        )}
      </section>

      <div className="admin-account-truths">
        {deleted ? null : (
          <StandingTruth
            name={name}
            data={data}
            standing={standing}
            act={act}
            onAct={open}
            onClose={close}
            onShut={async (kind, reason, evidence) => {
              const { account: next, emailed } = await shutOut(userId, kind, { evidence, reason });
              await storeStanding(next);
              const told = { name, emailed: emailed ? "yes" : "no" };
              announce(t(kind === "suspend" ? "suspend.done" : "close.done", told));
            }}
            onReopen={async (evidence) => {
              const { account: next, emailed } = await reopen(userId, evidence);
              await storeStanding(next);
              announce(t("reopen.done", { name, emailed: emailed ? "yes" : "no" }));
            }}
            onSendAgain={sendEmailAgain}
          />
        )}
        <UsageTruth data={data} />
        {deleted ? null : (
          <PictureTruth
            name={name}
            picture={picture.data}
            failed={picture.isError}
            onRetry={() => void picture.refetch()}
            act={act}
            onAct={open}
            onClose={close}
            onChange={async (kind, evidence) => {
              const { account: next } = await changePicture(userId, kind, evidence);
              queryClient.setQueryData(pictureQuery(userId).queryKey, next);
            }}
          />
        )}
      </div>

      <Record entries={accountHistory(t, dates.day, data, standing, picture.data)} />
    </div>
  );
}

/** What can be done about the plan, by who pays for it; why nothing can, where nothing can. */
function PlanActs({
  data: { plan, grant },
  onAct,
  writing,
  seat,
}: {
  data: Account;
  onAct: (act: Act) => void;
  writing: ReactNode;
  seat: ReactNode;
}) {
  const t = useT();
  const dates = useDates();
  let words: ReactNode;
  let open: ReactNode = null;
  if (plan.payer === "institution") {
    words = <p>{t("plan.seat.note")}</p>;
    open = seat;
  } else if (plan.payer === "card") {
    words = <p>{t(plan.ends_at_period_end ? "plan.card.endsNote" : "plan.card.note")}</p>;
    if (!plan.ends_at_period_end) {
      open = (
        <Button variant="outline" onClick={() => onAct({ kind: "stopRenewal" })}>
          {t("stopRenewal.open")}
        </Button>
      );
    }
  } else if (grant === null) {
    words = <p>{t("plan.none.note")}</p>;
  } else {
    words = (
      <>
        <p>{t("plan.free.by", { who: grant.granted_by, day: dates.day(grant.granted_at) })}</p>
        <blockquote dir="auto">{grant.reason}</blockquote>
      </>
    );
    open = (
      <Button variant="outline" onClick={() => onAct({ kind: "endGrant" })}>
        {t("endGrant.open")}
      </Button>
    );
  }
  return (
    <>
      <div className="admin-account-acts" hidden={writing !== null}>
        <div className="admin-account-why">{words}</div>
        {open}
      </div>
      {writing}
    </>
  );
}

/** Whether the person can use Eulen, and shutting them out or letting them back in. */
function StandingTruth({
  name,
  data: { account },
  standing,
  act,
  onAct,
  onClose,
  onShut,
  onReopen,
  onSendAgain,
}: {
  name: string;
  data: Account;
  standing: Standing | undefined;
  act: Act | null;
  onAct: (act: Act) => void;
  onClose: (done: boolean, said: string | undefined, sentenceRef: Sentence) => void;
  onShut: (
    kind: "suspend" | "close",
    reason: { en: string; ar: string },
    evidence: string,
  ) => Promise<void>;
  onReopen: (evidence: string) => Promise<void>;
  onSendAgain: (act: StandingAct) => Promise<Resent>;
}) {
  const t = useT();
  const dates = useDates();
  const [en, setEn] = useState("");
  const [ar, setAr] = useState("");
  const [checked, setChecked] = useState(false);
  const sentence = useRef<HTMLHeadingElement>(null);
  const announce = useAnnounce();
  const [sending, setSending] = useState(false);
  const [unsent, setUnsent] = useState<string | null>(null);
  // The account's own card says it too, and speaks only until the standing itself has been read.
  const { suspended_at: suspended, closed_at: closed } = standing ?? account;
  const kind = act?.kind === "suspend" || act?.kind === "close" ? act.kind : null;
  const last = standing?.history[0];

  function open(next: "suspend" | "close" | "reopen") {
    setEn("");
    setAr("");
    setChecked(false);
    setUnsent(null);
    onAct({ kind: next });
  }

  async function sendAgain(told: StandingAct) {
    setSending(true);
    setUnsent(null);
    let outcome: Resent = "unsent";
    let problem: string | null = null;
    try {
      outcome = await onSendAgain(told);
      if (outcome === "unsent") problem = t("standing.resend.failed");
      if (outcome === "changed") problem = t("standing.resend.changed");
    } catch (error) {
      problem = failureText(t, error);
    }
    setSending(false);
    setUnsent(problem);
    if (problem === null) {
      cue("success", { emphasis: "subtle" });
      announce(t("standing.resend.done"));
    } else {
      cue("error");
    }
    // The button goes with the email it was for, so the keyboard moves to the sentence before it does.
    if (outcome !== "unsent") requestAnimationFrame(() => sentence.current?.focus());
  }

  const writing =
    kind !== null ? (
      <ActForm
        key={kind}
        title={t(kind === "suspend" ? "suspend.title" : "close.title", { name })}
        note={t(kind === "suspend" ? "suspend.note" : "close.note")}
        submitLabel={t(kind === "suspend" ? "suspend.submit" : "close.submit")}
        pendingLabel={t(kind === "suspend" ? "suspend.pending" : "close.pending")}
        destructive
        check={() => {
          setChecked(true);
          return en.trim() !== "" && ar.trim() !== "";
        }}
        act={(evidence) => onShut(kind, { en: en.trim(), ar: ar.trim() }, evidence)}
        onClose={(done) => onClose(done, undefined, sentence)}
      >
        <Clause word={t("shut.telling")}>
          <div className="admin-both">
            <Textarea
              label={t("shut.english")}
              lang="en"
              dir="ltr"
              value={en}
              onValueChange={setEn}
              rows={3}
              autoResize
              resize="none"
              maxLength={2000}
              {...(checked && en.trim() === "" ? { error: t("shut.englishMissing") } : {})}
            />
            <Textarea
              label={t("shut.arabic")}
              lang="ar"
              dir="rtl"
              value={ar}
              onValueChange={setAr}
              rows={3}
              autoResize
              resize="none"
              maxLength={2000}
              {...(checked && ar.trim() === "" ? { error: t("shut.arabicMissing") } : {})}
            />
          </div>
          <p className="admin-clause-note">
            {t("shut.language", { language: account.preferred_language === "ar" ? "ar" : "en" })}
          </p>
        </Clause>
      </ActForm>
    ) : act?.kind === "reopen" ? (
      <ActForm
        title={t("reopen.title", { name })}
        note={t("reopen.note")}
        submitLabel={t("reopen.submit")}
        pendingLabel={t("reopen.pending")}
        act={onReopen}
        onClose={(done) => onClose(done, undefined, sentence)}
      />
    ) : null;

  const shut = closed ?? suspended;
  // Nobody can say it arrived: it was not sent, or the answer saying so was lost.
  const untold = last !== undefined && last.emailed_at === null ? last : null;
  const told =
    shut !== null && last?.reason_en
      ? t("standing.told", { words: last.reason_en, emailed: untold === null ? "yes" : "no" })
      : untold === null
        ? null
        : t("standing.untold");
  return (
    <Truth
      sentenceRef={sentence}
      writing={writing}
      more={
        told === null && unsent === null ? undefined : (
          <>
            {told === null ? null : <p>{told}</p>}
            {unsent === null ? null : <Failure>{unsent}</Failure>}
          </>
        )
      }
      acts={
        <>
          {untold === null ? null : (
            <Button
              variant="outline"
              loading={sending}
              loadingLabel={t("standing.resend.pending")}
              onClick={() => void sendAgain(untold)}
            >
              {t("standing.resend")}
            </Button>
          )}
          {shut === null ? null : (
            <Button variant="outline" onClick={() => open("reopen")}>
              {t("reopen.open")}
            </Button>
          )}
          {shut === null ? (
            <Button variant="outline" onClick={() => open("suspend")}>
              {t("suspend.open")}
            </Button>
          ) : null}
          {closed === null ? (
            <Button variant="outline" onClick={() => open("close")}>
              {t("close.open")}
            </Button>
          ) : null}
        </>
      }
    >
      {closed !== null
        ? t("standing.closed", { name, day: dates.day(closed) })
        : suspended !== null
          ? t("standing.suspended", { name, day: dates.day(suspended) })
          : t("standing.open", { name })}
    </Truth>
  );
}

/** What is left of one window, as a line that runs out. */
function Left({ label, left, of }: { label: string; left: number; of: number }) {
  const t = useT();
  const share = of <= 0 ? 0 : Math.min(1, Math.max(0, left / of));
  return (
    <li>
      <span>{label}</span>
      <span
        className="admin-left-track"
        aria-hidden="true"
        style={cssVariables({ "--left": share })}
      />
      <span className="admin-left-share">{t("usage.share", { share })}</span>
    </li>
  );
}

/** How much of the plan's allowance is left, as the API reports it. */
function UsageTruth({ data: { usage, plan } }: { data: Account }) {
  const t = useT();
  const free = usage.free_allowance;
  const pools: readonly { id: string; label: AdminMessageId; pool: Budget }[] = [
    { id: "general", label: "usage.messages", pool: usage.general },
    { id: "web", label: "usage.search", pool: usage.web_search },
  ];
  const metered = plan.tier !== "idle" && plan.status !== "paused";
  return (
    <Truth
      more={
        <>
          {metered ? (
            <ul className="admin-left">
              {pools.flatMap(({ id, label, pool }) => [
                <Left
                  key={`${id}-hours`}
                  label={t("usage.hours", { what: t(label) })}
                  left={pool.remaining_5h}
                  of={pool.capacity_5h}
                />,
                <Left
                  key={`${id}-days`}
                  label={t("usage.days", { what: t(label) })}
                  left={pool.remaining_5d}
                  of={pool.capacity_5d}
                />,
              ])}
            </ul>
          ) : null}
          {usage.overage_credits > 0 ? (
            <p>{t("usage.credits", { count: usage.overage_credits })}</p>
          ) : null}
        </>
      }
    >
      {metered
        ? t("usage.title")
        : t(free?.session_used === false ? "usage.free.unused" : "usage.free.used")}
    </Truth>
  );
}

/** The picture others see beside their name. */
function PictureTruth({
  name,
  picture,
  failed,
  onRetry,
  act,
  onAct,
  onClose,
  onChange,
}: {
  name: string;
  picture: Picture | undefined;
  failed: boolean;
  onRetry: () => void;
  act: Act | null;
  onAct: (act: Act) => void;
  onClose: (done: boolean, said: string | undefined, sentenceRef: Sentence) => void;
  onChange: (kind: "remove" | "suspend" | "restore", evidence: string) => Promise<void>;
}) {
  const t = useT();
  const sentence = useRef<HTMLHeadingElement>(null);
  if (picture === undefined) {
    return failed ? (
      <Truth
        acts={
          <Button variant="outline" onClick={onRetry}>
            {t("problem.retry")}
          </Button>
        }
      >
        {t("picture.failed")}
      </Truth>
    ) : null;
  }
  const kind = act?.kind === "picture" ? act.act : null;
  const stopped = picture.suspended_at !== null;
  const [shown] = picture.pictures;
  return (
    <Truth
      sentenceRef={sentence}
      acts={
        stopped ? (
          <Button variant="outline" onClick={() => onAct({ kind: "picture", act: "restore" })}>
            {t("picture.restore.open")}
          </Button>
        ) : (
          <>
            {shown === undefined ? null : (
              <Button variant="outline" onClick={() => onAct({ kind: "picture", act: "remove" })}>
                {t("picture.remove.open")}
              </Button>
            )}
            <Button variant="outline" onClick={() => onAct({ kind: "picture", act: "suspend" })}>
              {t("picture.suspend.open")}
            </Button>
          </>
        )
      }
      writing={
        kind === null ? null : (
          <ActForm
            key={kind}
            title={t(`picture.${kind}.title`, { name })}
            note={t(`picture.${kind}.note`)}
            submitLabel={t(`picture.${kind}.submit`)}
            pendingLabel={t("picture.pending")}
            destructive={kind !== "restore"}
            act={(evidence) => onChange(kind, evidence)}
            onClose={(done) => onClose(done, t(`picture.${kind}.done`, { name }), sentence)}
          />
        )
      }
    >
      {stopped
        ? t("picture.stopped", { name })
        : shown === undefined
          ? t("picture.none", { name })
          : t(shown.source === "provider" ? "picture.provider" : "picture.upload", { name })}
    </Truth>
  );
}
