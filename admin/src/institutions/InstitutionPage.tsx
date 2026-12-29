import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type RefObject, useRef, useState } from "react";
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
import { isAddress } from "../lib/address";
import { AdminError } from "../lib/api";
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
  sessionQuery,
} from "../lib/queries";
import type { InstitutionDetail, InstitutionEvent, PaidTier } from "../lib/schemas";
import { type Translate, useT } from "../lib/t";
import { Discount } from "./Discount";
import { IssuedKeys } from "./IssuedKeys";
import { KeyBatches, seatBatches } from "./KeyBatches";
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
  const staff = useQuery(sessionQuery).data?.email;
  const seatsSentence = useRef<HTMLHeadingElement>(null);
  const termSentence = useRef<HTMLHeadingElement>(null);
  const adminSentence = useRef<HTMLHeadingElement>(null);
  const [act, setAct] = useState<Act | null>(null);
  const [keys, setKeys] = useState<readonly string[] | null>(null);
  // Seats added from this page whose keys were lost with the answer, by their entry in the record.
  const [lost, setLost] = useState<readonly InstitutionEvent[]>([]);
  // The institution as it was when seats began to be added. The total is counted from it, never from
  // what the page shows now, so sending it again after a lost answer adds nothing twice.
  const [before, setBefore] = useState(data);
  const unanswered = useRef(false);
  // Whose keys are replaced: one addition's, by its entry in the record, or null for every unused key.
  const [batch, setBatch] = useState<string | null>(null);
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
  const total = before.seats + (adding ?? 0);
  const quote = useQuery({
    ...quoteQuery(total, tier),
    enabled: act === "seats" && adding !== null,
  });
  const [lostNow] = lost;
  const lostCount = lostNow?.seats ?? 0;
  const batches = seatBatches(data.events);
  const chosen = batches.find(({ event_id }) => event_id === batch);

  const store = (next: InstitutionDetail) => {
    queryClient.setQueryData(institutionQuery(id).queryKey, next);
    return queryClient.invalidateQueries({ queryKey: institutionsQuery.queryKey });
  };

  async function add(evidence: string) {
    const answer = await addSeats(id, { seats: total, discount, evidence }).catch(
      async (error: unknown) => {
        // No answer came, or the pool is not what the page showed: the institution says how it stands.
        const failed = error instanceof AdminError ? error.kind : null;
        if (failed !== "no_answer" && failed !== "refused") throw error;
        if (failed === "no_answer") unanswered.current = true;
        const there = await queryClient
          .fetchQuery({ ...institutionQuery(id), staleTime: 0 })
          .catch(() => {
            throw error;
          });
        if (there.seats < total) throw error;
        return { institution: there, activation_keys: [] };
      },
    );
    const { institution: next, activation_keys: given } = answer;
    await store(next);
    // Only where one sent from here got no answer: their own additions elsewhere came with their keys.
    const known = new Set(before.events.map(({ event_id }) => event_id));
    const added = next.events.filter(
      ({ event_id, kind, actor }) =>
        unanswered.current && kind === "seats_added" && actor === staff && !known.has(event_id),
    );
    // The latest is the one just answered. Any other was carried out without an answer.
    const keyless = given.length > 0 ? added.slice(0, -1) : added;
    if (given.length === 0 && keyless.length === 0) {
      setBefore(next);
      throw new AdminError("refused", {
        detail: t("seats.add.already", { name, count: next.seats }),
      });
    }
    setLost((earlier) => [...earlier, ...keyless]);
    if (given.length > 0) setKeys(given);
    announce(
      given.length > 0
        ? t("seats.add.done", { name })
        : t("seats.lost", { count: keyless[0]?.seats ?? 0 }),
    );
  }

  async function replace(evidence: string) {
    const answer = await replaceKeys(id, { event_id: batch, evidence });
    await store(answer.institution);
    if (answer.activation_keys.length === 0) {
      throw new AdminError("refused", { detail: t("seats.keys.none") });
    }
    setLost(batch === null ? [] : lost.filter(({ event_id }) => event_id !== batch));
    setKeys(answer.activation_keys);
    announce(t("seats.keys.done"));
  }

  function start(next: Act) {
    setBefore(data);
    unanswered.current = false;
    setBatch(lostNow?.event_id ?? null);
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

  /**
   * An act is over: the keyboard goes to the sentence it changed. Where it gave out keys the sentences
   * are out of sight, and the keys have taken the keyboard already.
   */
  function close(done: boolean, sentenceRef: RefObject<HTMLElement | null>, said?: string) {
    setAct(null);
    if (!done) return;
    if (said !== undefined) announce(said);
    requestAnimationFrame(() => sentenceRef.current?.focus());
  }

  return (
    <div className="admin-institution">
      <header className="admin-institution-head">
        <h1 tabIndex={-1}>
          <bdi>{name}</bdi>
        </h1>
        <p>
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
          planned={act === "seats" ? Math.max(0, total - seats) : 0}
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
            requestAnimationFrame(() => seatsSentence.current?.focus());
          }}
        />
      )}

      {/* While keys are on the page, putting them away is the one thing to do. */}
      <div className="admin-institution-truths" hidden={keys !== null}>
        <Truth
          sentenceRef={seatsSentence}
          more={
            lostNow !== undefined ? (
              <p>{t("seats.lost", { count: lostCount })}</p>
            ) : open === 0 ? undefined : (
              <p>{t("seats.openNote", { count: open })}</p>
            )
          }
          acts={
            <>
              {seats >= MOST_SEATS || lapsed ? null : (
                <Button variant="outline" onClick={() => start("seats")}>
                  {t("seats.add.open")}
                </Button>
              )}
              {open === 0 ? null : (
                <Button variant="outline" onClick={() => start("keys")}>
                  {t(lostNow === undefined ? "seats.keys.open" : "seats.lost.open")}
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
                noAnswer={t("seats.add.noAnswer")}
                check={() => {
                  setChecked(true);
                  return adding !== null;
                }}
                act={add}
                onClose={(done) => close(done, seatsSentence)}
              >
                <Clause word={t("seats.add.word")}>
                  <div className="admin-institution-seats">
                    <NumberField
                      aria-label={t("seats.add.count")}
                      value={adding}
                      onValueChange={setAdding}
                      min={1}
                      max={MOST_SEATS - before.seats}
                      {...(checked && adding === null ? { error: t("open.seatsMissing") } : {})}
                    />
                    <span className="admin-clause-unit" aria-hidden="true">
                      {t("open.seatsUnit", { count: adding ?? 0 })}
                    </span>
                  </div>
                  {adding === null ? null : (
                    <p className="admin-clause-note">{t("seats.add.total", { count: total })}</p>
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
                pendingLabel={t("seats.keys.pending")}
                noAnswer={t("seats.keys.noAnswer")}
                act={replace}
                onClose={(done) => close(done, seatsSentence)}
                {...(chosen === undefined
                  ? {
                      title: t("seats.keys.title", { count: open }),
                      note: t("seats.keys.note", { count: open }),
                      submitLabel: t("seats.keys.submit", { count: open }),
                      destructive: true,
                    }
                  : chosen.event_id === lostNow?.event_id
                    ? {
                        title: t("seats.lost.title", { count: lostCount }),
                        note: t("seats.lost.note"),
                        submitLabel: t("seats.lost.submit", { count: lostCount }),
                      }
                    : {
                        title: t("seats.batch.title", { count: chosen.seats ?? 0 }),
                        note: t("seats.batch.note"),
                        submitLabel: t("seats.batch.submit"),
                        destructive: true,
                      })}
              >
                {batches.length < 2 ? null : (
                  <Clause word={t("open.for")}>
                    <KeyBatches batches={batches} value={batch} onValueChange={setBatch} />
                  </Clause>
                )}
              </ActForm>
            ) : null
          }
        >
          {t("seats.taken", { taken, seats })}
        </Truth>

        <Truth
          sentenceRef={termSentence}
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
                onClose={(done) => close(done, termSentence, t("term.renew.done", { name }))}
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
                onClose={(done) => close(done, termSentence, t("term.lapse.done", { name }))}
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
          sentenceRef={adminSentence}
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
                  return isAddress(email.trim());
                }}
                act={async (evidence) => {
                  await store((await nameAdmin(id, { email: email.trim(), evidence })).institution);
                }}
                onClose={(done) => close(done, adminSentence, t("admin.name.done", { name }))}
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
                    {...(checked && !isAddress(email.trim())
                      ? { error: t("find.wholeAddress") }
                      : {})}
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
