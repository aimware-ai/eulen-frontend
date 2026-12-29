import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useDeferredValue, useRef, useState } from "react";
import { ButtonLink } from "../../../src/components/button";
import { DatePicker } from "../../../src/components/date-picker";
import { Disclosure } from "../../../src/components/disclosure";
import { Input } from "../../../src/components/input";
import { NumberField } from "../../../src/components/number-field";
import { Segment, SegmentedControl } from "../../../src/components/segmented-control";
import { StateMessage } from "../../../src/components/state-message";
import { useRouterAnchor } from "../../../src/features/chat/anchor";
import { ActForm, Clause } from "../components/act-form";
import { toPageStart } from "../components/page-start";
import { PerchedEulen } from "../components/perch";
import { AdminError } from "../lib/api";
import { endOfDay, monthsFromToday, tomorrow, useDates } from "../lib/dates";
import { institutionQuery, institutionsQuery, openInstitution, quoteQuery } from "../lib/queries";
import { PAID_TIERS, type PaidTier } from "../lib/schemas";
import { useT } from "../lib/t";
import { Discount } from "./Discount";
import { IssuedKeys } from "./IssuedKeys";
import { SeatHall } from "./SeatHall";
import "./institution-page.css";

/** The API's bound on one institution's pool (`MAX_SEATS`, eulen-backend `eulen/billing/admin.py`). */
export const MOST_SEATS = 10_000;
/** A Stripe customer's id, by the API's own rule (the same file). */
const STRIPE_CUSTOMER = /^cus_[A-Za-z0-9]+$/;

/**
 * Opening an institution (docs/design/56-admin.md §6): one sentence, and its hall filling with seats as
 * they are written. Sent, it answers with the seats' keys, which are shown here once.
 */
export function OpenInstitution() {
  const t = useT();
  const dates = useDates();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const renderLink = useRouterAnchor();
  // Chosen here, once: an answer that never arrives can still be looked for, and the API opens one
  // institution under it however often this is sent.
  const [institutionId] = useState(() => crypto.randomUUID());
  const unanswered = useRef(false);
  const [name, setName] = useState("");
  const [tier, setTier] = useState<PaidTier>("pro");
  const [seats, setSeats] = useState<number | null>(100);
  const [paidThrough, setPaidThrough] = useState<string | null>(() => monthsFromToday(12));
  const [discount, setDiscount] = useState<number | null>(null);
  const [customer, setCustomer] = useState("");
  const [invoiced, setInvoiced] = useState(false);
  const [checked, setChecked] = useState(false);
  const [opened, setOpened] = useState<{ name: string; keys: readonly string[] | null } | null>(
    null,
  );
  const drawn = useDeferredValue(seats ?? 0);
  const quote = useQuery({ ...quoteQuery(seats ?? 1, tier), enabled: seats !== null });
  const customerWrong = customer.trim() !== "" && !STRIPE_CUSTOMER.test(customer.trim());

  const toPage = () =>
    void navigate({ to: "/institutions/$institutionId", params: { institutionId } });

  if (opened !== null) {
    return (
      <div className="admin-institution">
        {opened.keys === null ? (
          <StateMessage
            tone="failure"
            character="failed"
            headingLevel={1}
            title={t("open.lost", { name: opened.name })}
            description={t("open.lostNote")}
            action={
              <ButtonLink
                href={`/institutions/${encodeURIComponent(institutionId)}`}
                variant="primary"
                render={renderLink}
              >
                {t("open.lostGo", { name: opened.name })}
              </ButtonLink>
            }
          />
        ) : (
          <>
            <header className="admin-institution-head">
              <h1>
                <bdi>{opened.name}</bdi>
              </h1>
            </header>
            <div className="admin-institution-hall">
              <SeatHall seats={opened.keys.length} taken={0}>
                <PerchedEulen />
              </SeatHall>
            </div>
            <IssuedKeys institution={opened.name} keys={opened.keys} onDone={toPage} />
          </>
        )}
      </div>
    );
  }

  return (
    <div className="admin-institution">
      <div className="admin-institution-hall">
        <SeatHall seats={0} taken={0} planned={drawn}>
          <PerchedEulen />
        </SeatHall>
      </div>
      <ActForm
        title={t("open.title")}
        headingLevel={1}
        submitLabel={t("open.submit")}
        pendingLabel={t("open.pending")}
        noAnswer={t("open.noAnswer")}
        check={() => {
          setChecked(true);
          // A field put away is brought back to say what is wrong with it.
          if (customerWrong) setInvoiced(true);
          return name.trim() !== "" && seats !== null && paidThrough !== null && !customerWrong;
        }}
        act={async (evidence) => {
          const title = name.trim();
          const body = {
            institution_id: institutionId,
            name: title,
            tier,
            seats: seats ?? 0,
            discount,
            paid_through: endOfDay(paidThrough ?? "").toISOString(),
            stripe_customer_id: customer.trim() === "" ? null : customer.trim(),
            evidence,
          };
          try {
            const { activation_keys } = await openInstitution(body);
            setOpened({ name: title, keys: activation_keys });
          } catch (error) {
            if (!(error instanceof AdminError)) throw error;
            if (error.kind === "no_answer") unanswered.current = true;
            if (!unanswered.current) throw error;
            // This one got no answer, or is refused after one that did not: that one may have been
            // carried out. Looked for by the id chosen here, it is there or it is not.
            const there = await queryClient
              .fetchQuery({ ...institutionQuery(institutionId), staleTime: 0 })
              .catch(() => {
                throw error;
              });
            setOpened({ name: there.name, keys: null });
            // The form is gone, and the keyboard with it.
            requestAnimationFrame(toPageStart);
          }
          await queryClient.invalidateQueries({ queryKey: institutionsQuery.queryKey });
        }}
        onClose={(done) => {
          if (!done) void navigate({ to: "/institutions" });
        }}
      >
        <Clause word={t("open.for")}>
          <Input
            aria-label={t("open.name")}
            placeholder={t("open.namePlaceholder")}
            value={name}
            onValueChange={setName}
            maxLength={200}
            showCount={false}
            autoComplete="off"
            dir="auto"
            {...(checked && name.trim() === "" ? { error: t("open.nameMissing") } : {})}
          />
        </Clause>
        <Clause word={t("open.with")}>
          <div className="admin-institution-seats">
            <NumberField
              aria-label={t("open.seats")}
              value={seats}
              onValueChange={setSeats}
              min={1}
              max={MOST_SEATS}
              {...(checked && seats === null ? { error: t("open.seatsMissing") } : {})}
            />
            <span className="admin-clause-unit" aria-hidden="true">
              {t("open.seatsUnit", { count: seats ?? 0 })}
            </span>
            <SegmentedControl
              aria-label={t("open.plan")}
              value={tier}
              onValueChange={(next) => setTier(PAID_TIERS.find((paid) => paid === next) ?? tier)}
            >
              {PAID_TIERS.map((paid) => (
                <Segment key={paid} value={paid}>
                  {t(`tier.${paid}`)}
                </Segment>
              ))}
            </SegmentedControl>
          </div>
        </Clause>
        <Clause word={t("open.until")}>
          <DatePicker
            aria-label={t("open.paidThrough")}
            value={paidThrough}
            min={tomorrow()}
            onValueChange={setPaidThrough}
            required
            {...(checked && paidThrough === null ? { error: t("open.paidThroughMissing") } : {})}
          />
          {paidThrough === null ? null : (
            <p className="admin-clause-note">
              {t("open.untilNote", { day: dates.day(endOfDay(paidThrough)) })}
            </p>
          )}
        </Clause>
        {seats === null ? null : (
          <Clause word={t("open.at")}>
            <Discount quote={quote} value={discount} onValueChange={setDiscount} />
          </Clause>
        )}
        <Disclosure label={t("open.stripe")} open={invoiced} onOpenChange={setInvoiced}>
          <Input
            label={t("open.stripeCustomer")}
            description={t("open.stripeNote")}
            placeholder="cus_…"
            value={customer}
            onValueChange={setCustomer}
            maxLength={255}
            showCount={false}
            autoComplete="off"
            spellCheck={false}
            dir="ltr"
            {...(checked && customerWrong ? { error: t("open.stripeWrong") } : {})}
          />
        </Disclosure>
      </ActForm>
    </div>
  );
}
