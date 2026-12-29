import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Button } from "../../../src/components/button";
import { DatePicker } from "../../../src/components/date-picker";
import {
  addMonths,
  dayFromIso,
  isoFromDay,
} from "../../../src/components/date-picker/calendar-date";
import { Input } from "../../../src/components/input";
import { NumberField } from "../../../src/components/number-field";
import { ActForm, Clause } from "../components/act-form";
import { useAnnounce } from "../components/announce";
import { PerchedEulen } from "../components/perch";
import { Record, type RecordEntry } from "../components/record";
import { Loading, Problem } from "../components/states";
import { Truth } from "../components/truth";
import { calendarDay, endOfDay, monthsFromToday, tomorrow, useDates } from "../lib/dates";
import type { AdminMessageId } from "../lib/messages";
import {
  addSeats,
  institutionQuery,
  institutionsQuery,
  lapseInstitution,
  nameAdmin,
  quoteQuery,
  renewInstitution,
  replaceKeys,
} from "../lib/queries";
import type { InstitutionDetail, InstitutionEvent, PaidTier } from "../lib/schemas";
import { type Translate, useT } from "../lib/t";
import { Discount } from "./Discount";
import { IssuedKeys } from "./IssuedKeys";
import { MOST_SEATS } from "./OpenInstitution";
import { SeatHall } from "./SeatHall";
import "./institution-page.css";

type Act = "seats" | "keys" | "renew" | "lapse" | "admin";

export function InstitutionPage({ institutionId }: { institutionId: string }) {
  const institution = useQuery(institutionQuery(institutionId));
  if (institution.data !== undefined) {
    return <InstitutionView key={institutionId} data={institution.data} />;
  }
  if (institution.isError) {
    return <Problem error={institution.error} onRetry={() => void institution.refetch()} />;
  }
  return <Loading label="institution.loading" />;
}

function InstitutionView({ data }: { data: InstitutionDetail }) {
  const t = useT();
  const dates = useDates();
  const queryClient = useQueryClient();
  const announce = useAnnounce();
  const answer = useRef<HTMLParagraphElement>(null);
  const [act, setAct] = useState<Act | null>(null);
  const [keys, setKeys] = useState<readonly string[] | null>(null);
  const [adding, setAdding] = useState<number | null>(null);
  const [discount, setDiscount] = useState<number | null>(null);
  const [until, setUntil] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [checked, setChecked] = useState(false);

  const { institution_id: id, name, seats, seats_redeemed: taken } = data;
  const lapsed = data.status === "lapsed";
  const open = seats - taken;
  const plan = t(`tier.${data.tier}`);
  // Seats are sold on a paid plan only, so this never stands in for anything.
  const tier: PaidTier = data.tier === "idle" ? "plus" : data.tier;
  const quote = useQuery({
    ...quoteQuery(seats + (adding ?? 0), tier),
    enabled: act === "seats" && adding !== null,
  }).data;

  const store = (next: InstitutionDetail) => {
    queryClient.setQueryData(institutionQuery(id).queryKey, next);
    return queryClient.invalidateQueries({ queryKey: institutionsQuery.queryKey });
  };

  function start(next: Act) {
    setAdding(null);
    setDiscount(null);
    setEmail("");
    setChecked(false);
    if (next === "renew") {
      // A year on from where the term ends, or from today where it has ended: the usual next contract.
      const end = data.paid_through === null ? null : dayFromIso(calendarDay(data.paid_through));
      const fromEnd = end === null ? null : isoFromDay(addMonths(end, 12));
      setUntil(fromEnd !== null && fromEnd > tomorrow() ? fromEnd : monthsFromToday(12));
    }
    setAct(next);
  }

  /** An act is over. Where it gave out keys, they have taken the keyboard already. */
  function close(done: boolean, words: string, toKeys = false) {
    setAct(null);
    if (!done) return;
    announce(words);
    if (!toKeys) requestAnimationFrame(() => answer.current?.focus({ preventScroll: true }));
  }

  return (
    <div className="admin-institution">
      <header className="admin-institution-head">
        <h1 tabIndex={-1}>
          <bdi>{name}</bdi>
        </h1>
        <p ref={answer} tabIndex={-1}>
          {lapsed
            ? t("institution.lapsed", { plan, seats })
            : data.paid_through === null
              ? t("institution.noTerm", { plan, seats })
              : t("institution.until", { plan, seats, day: dates.day(data.paid_through) })}
        </p>
      </header>

      <div className="admin-institution-hall">
        <SeatHall
          seats={seats}
          taken={taken}
          planned={act === "seats" ? (adding ?? 0) : 0}
          lapsed={lapsed}
        >
          <PerchedEulen asleep={lapsed} />
        </SeatHall>
      </div>

      {keys === null ? null : (
        <IssuedKeys
          institution={name}
          keys={keys}
          onDone={() => {
            setKeys(null);
            requestAnimationFrame(() => answer.current?.focus({ preventScroll: true }));
          }}
        />
      )}

      {/* While keys are on the page, putting them away is the one thing to do. */}
      <div className="admin-institution-truths" hidden={keys !== null}>
        <Truth
          more={open === 0 ? undefined : <p>{t("seats.openNote", { count: open })}</p>}
          acts={
            <>
              {seats >= MOST_SEATS || lapsed ? null : (
                <Button variant="outline" onClick={() => start("seats")}>
                  {t("seats.add.open")}
                </Button>
              )}
              {open === 0 ? null : (
                <Button variant="outline" onClick={() => start("keys")}>
                  {t("seats.keys.open")}
                </Button>
              )}
            </>
          }
          writing={
            act === "seats" ? (
              <ActForm
                headingLevel={2}
                title={t("seats.add.title", { name })}
                submitLabel={t("seats.add.submit", { count: adding ?? 0 })}
                pendingLabel={t("seats.add.pending")}
                check={() => {
                  setChecked(true);
                  return adding !== null;
                }}
                act={async (evidence) => {
                  const next = await addSeats(id, {
                    seats: seats + (adding ?? 0),
                    discount,
                    evidence,
                  });
                  if (next.activation_keys.length > 0) setKeys(next.activation_keys);
                  await store(next.institution);
                }}
                onClose={(done) => close(done, t("seats.add.done", { name }), true)}
              >
                <Clause word={t("seats.add.word")}>
                  <div className="admin-institution-seats">
                    <NumberField
                      aria-label={t("seats.add.count")}
                      value={adding}
                      onValueChange={setAdding}
                      min={1}
                      max={MOST_SEATS - seats}
                      {...(checked && adding === null ? { error: t("open.seatsMissing") } : {})}
                    />
                    <span className="admin-clause-unit" aria-hidden="true">
                      {t("open.seatsUnit", { count: adding ?? 0 })}
                    </span>
                  </div>
                  {adding === null ? null : (
                    <p className="admin-clause-note">
                      {t("seats.add.total", { count: seats + adding })}
                    </p>
                  )}
                </Clause>
                {adding === null ? null : (
                  <Clause word={t("open.at")}>
                    <Discount quote={quote} value={discount} onValueChange={setDiscount} />
                  </Clause>
                )}
              </ActForm>
            ) : act === "keys" ? (
              <ActForm
                headingLevel={2}
                title={t("seats.keys.title", { count: open })}
                note={t("seats.keys.note", { count: open })}
                submitLabel={t("seats.keys.submit", { count: open })}
                pendingLabel={t("seats.keys.pending")}
                destructive
                act={async (evidence) => {
                  const next = await replaceKeys(id, evidence);
                  if (next.activation_keys.length > 0) setKeys(next.activation_keys);
                  await store(next.institution);
                }}
                onClose={(done) => close(done, t("seats.keys.done"), true)}
              />
            ) : null
          }
        >
          {t("seats.taken", { taken, seats })}
        </Truth>

        <Truth
          more={lapsed ? <p>{t("term.lapsedNote")}</p> : undefined}
          acts={
            <>
              <Button variant="outline" onClick={() => start("renew")}>
                {t("term.renew.open")}
              </Button>
              {lapsed ? null : (
                <Button variant="outline" onClick={() => start("lapse")}>
                  {t("term.lapse.open")}
                </Button>
              )}
            </>
          }
          writing={
            act === "renew" ? (
              <ActForm
                headingLevel={2}
                title={t("term.renew.title", { name })}
                note={lapsed ? t("term.renew.noteLapsed") : t("term.renew.note")}
                submitLabel={t("term.renew.submit")}
                pendingLabel={t("term.renew.pending")}
                check={() => {
                  setChecked(true);
                  return until !== null;
                }}
                act={async (evidence) => {
                  const next = await renewInstitution(id, {
                    paid_through: endOfDay(until ?? "").toISOString(),
                    evidence,
                  });
                  await store(next.institution);
                }}
                onClose={(done) => close(done, t("term.renew.done", { name }))}
              >
                <Clause word={t("open.until")}>
                  <DatePicker
                    aria-label={t("open.paidThrough")}
                    value={until}
                    min={tomorrow()}
                    onValueChange={setUntil}
                    required
                    {...(checked && until === null ? { error: t("open.paidThroughMissing") } : {})}
                  />
                </Clause>
              </ActForm>
            ) : act === "lapse" ? (
              <ActForm
                headingLevel={2}
                title={t("term.lapse.title", { name })}
                note={
                  data.paid_through === null
                    ? t("term.lapse.note")
                    : t("term.lapse.noteUntil", { day: dates.day(data.paid_through) })
                }
                submitLabel={t("term.lapse.submit")}
                pendingLabel={t("term.lapse.pending")}
                destructive
                act={async (evidence) => {
                  await store((await lapseInstitution(id, evidence)).institution);
                }}
                onClose={(done) => close(done, t("term.lapse.done", { name }))}
              />
            ) : null
          }
        >
          {lapsed
            ? t("term.lapsed")
            : data.paid_through === null
              ? t("term.none")
              : t("term.until", { day: dates.day(data.paid_through) })}
        </Truth>

        <Truth
          more={<p>{t("admin.note")}</p>}
          acts={
            <Button variant="outline" onClick={() => start("admin")}>
              {t(data.admin_email === null ? "admin.name.open" : "admin.change.open")}
            </Button>
          }
          writing={
            act === "admin" ? (
              <ActForm
                headingLevel={2}
                title={t("admin.name.title", { name })}
                note={t(data.admin_email === null ? "admin.name.note" : "admin.change.note")}
                submitLabel={t("admin.name.submit")}
                pendingLabel={t("admin.name.pending")}
                check={() => {
                  setChecked(true);
                  return email.includes("@");
                }}
                act={async (evidence) => {
                  await store((await nameAdmin(id, { email: email.trim(), evidence })).institution);
                }}
                onClose={(done) => close(done, t("admin.name.done", { name }))}
              >
                <Clause word={t("admin.name.word")}>
                  <Input
                    aria-label={t("admin.name.email")}
                    placeholder={t("find.placeholder")}
                    inputMode="email"
                    value={email}
                    onValueChange={setEmail}
                    maxLength={320}
                    showCount={false}
                    autoComplete="off"
                    spellCheck={false}
                    dir="ltr"
                    {...(checked && !email.includes("@") ? { error: t("find.wholeAddress") } : {})}
                  />
                </Clause>
              </ActForm>
            ) : null
          }
        >
          {data.admin_email === null
            ? t("admin.none")
            : t(data.admin_deleted === true ? "admin.gone" : "admin.is", {
                email: data.admin_email,
              })}
        </Truth>
      </div>

      <Record entries={institutionHistory(t, dates.day, data.events)} />
    </div>
  );
}

const EVENT_SENTENCES: Readonly<Record<string, AdminMessageId>> = {
  provisioned: "record.institution.provisioned",
  lapsed: "record.institution.lapsed",
  renewed: "record.institution.renewed",
  admin_designated: "record.institution.admin",
  seats_added: "record.institution.seats",
  keys_replaced: "record.institution.keys",
  invoice_paid: "record.institution.paid",
  invoice_payment_failed: "record.institution.paymentFailed",
};

function institutionHistory(
  t: Translate,
  day: (at: string) => string,
  events: readonly InstitutionEvent[],
): RecordEntry[] {
  return events.map((event) => ({
    id: event.event_id,
    at: event.at,
    text: t(EVENT_SENTENCES[event.kind] ?? "record.institution.other", {
      who: event.actor ?? "",
      seats: event.seats ?? 0,
      day: event.paid_through === null ? "" : day(event.paid_through),
      email: event.admin_email ?? "",
      invoice: event.stripe_invoice_id ?? "",
    }),
    reason: event.evidence,
  }));
}
