import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import { FormattedMessage, useIntl } from "react-intl";
import { Banner } from "../../components/banner";
import { Button, ButtonLink } from "../../components/button";
import { Facts } from "../../components/facts";
import {
  createDataTableColumnHelper,
  DataTable,
  type DataTableColumnDef,
  type SortingState,
} from "../../components/data-table";
import { Placeholder } from "../../components/placeholder";
import { SplitBar } from "../../components/split-bar";
import { StateMessage } from "../../components/state-message";
import { toast } from "../../components/toast/toast";
import { ApiError, useApiClient } from "../../lib/api";
import { useOnline } from "../../lib/network/online";
import { saveBlob } from "../../lib/save-blob";
import { longDate, planName } from "../billing/words";
import { useRouterAnchor } from "../chat/anchor";
import { failureToast } from "../chat/failures";
import { ME_KEY, useMe } from "../preferences/usePreferences";
import "../shell/shell.css";
import {
  fetchSeats,
  fetchStudentsFile,
  fetchUsage,
  type InstitutionSeats,
  type InstitutionUsage,
  studentsFileName,
} from "./api";
import { InstitutionI18n } from "./InstitutionI18n";
import { keyLink } from "./key";
import type { MessageId } from "./messages";
import { type HolderRow, holderRows, standingOf } from "./standing";
import { SupportLink } from "../support/SupportLink";
import "./institution.css";
import "./key.css";

export const SEATS_KEY = ["institution", "seats"] as const;
export const INSTITUTION_USAGE_KEY = ["institution", "usage"] as const;

/** Read again when the page regains focus, and not more often than this while it is open. */
const FRESH_MS = 30_000;

const CREDITS = { maximumFractionDigits: 1 } as const;

function useT(): (id: MessageId, values?: Record<string, string | number>) => string {
  const intl = useIntl();
  return (id, values) => intl.formatMessage({ id }, values);
}

function isRefused(error: unknown): boolean {
  return error instanceof ApiError && error.code === "not_entitled";
}

/** The page for anyone but the admin: what it is for, and the student's own way in (a key). */
function NotAdmin() {
  const t = useT();
  const renderLink = useRouterAnchor();
  return (
    <StateMessage
      tone="unavailable"
      headingLevel={2}
      title={t("institution.notAdmin.title")}
      description={t("institution.notAdmin.description")}
      action={
        <div className="eulen-key-actions">
          <ButtonLink href="/activate" render={renderLink} variant="outline">
            {t("institution.notAdmin.useKey")}
          </ButtonLink>
          <ButtonLink href="/" render={renderLink} variant="ghost">
            {t("institution.notAdmin.toChat")}
          </ButtonLink>
        </div>
      }
    />
  );
}

function Page({ children, busy = false }: { children: ReactNode; busy?: boolean }) {
  return (
    <div className="eulen-settings-page" {...(busy ? { "aria-busy": true } : {})}>
      <div className="eulen-page eulen-institution-page">{children}</div>
    </div>
  );
}

function Loading() {
  const t = useT();
  return (
    <Page busy>
      <output className="eulen-visually-hidden">{t("institution.loading")}</output>
      <Placeholder variant="lines" count={2} />
      <Placeholder variant="block" />
      <Placeholder variant="lines" count={6} />
    </Page>
  );
}

/** The columns of the seats in use: address, activation, and the use where it was read. */
function useColumns(): DataTableColumnDef<HolderRow>[] {
  const intl = useIntl();
  // Rebuilt only when the language changes: new columns make the table read every row again.
  return useMemo(() => {
    const t = (id: MessageId) => intl.formatMessage({ id });
    const column = createDataTableColumnHelper<HolderRow>();
    return [
      column.accessor("email", {
        header: t("institution.column.email"),
        sortFn: "text",
        enableHiding: false,
        cell: (info) => (
          <bdi className="eulen-institution-email" dir="ltr">
            {info.getValue()}
          </bdi>
        ),
      }),
      column.accessor((row) => (row.redeemedAt === null ? 0 : Date.parse(row.redeemedAt)), {
        id: "activated",
        header: t("institution.column.activated"),
        sortFn: "basic",
        enableGlobalFilter: false,
        meta: { align: "end" },
        cell: (info) =>
          info.getValue() === 0 ? "" : intl.formatDate(info.getValue(), { dateStyle: "medium" }),
      }),
      column.accessor((row) => row.usage?.actions ?? 0, {
        id: "actions",
        header: t("institution.actions"),
        sortFn: "basic",
        enableGlobalFilter: false,
        meta: { align: "end" },
        cell: (info) => intl.formatNumber(info.getValue()),
      }),
      column.accessor((row) => Number(row.usage?.credits_spent ?? 0), {
        id: "credits",
        header: t("institution.credits"),
        sortFn: "basic",
        enableGlobalFilter: false,
        meta: { align: "end" },
        cell: (info) => intl.formatNumber(info.getValue(), CREDITS),
      }),
    ];
  }, [intl]);
}

/** The shape of a key link, the placeholder named by the caption under it. */
const EXAMPLE_LINK = keyLink("KEY");

const BY_EMAIL: SortingState = [{ id: "email", desc: false }];
const PAGE_SIZE = 20;

function Standing({ seats, now }: { seats: InstitutionSeats; now: Date }) {
  const t = useT();
  const intl = useIntl();
  const standing = standingOf(seats, now);
  if (standing === "active") return null;
  const date = longDate(intl, seats.paid_through);
  const plan = planName(intl, seats.tier);
  let words: string;
  if (standing === "ended") {
    words = t("institution.ended", { date: date ?? "" });
  } else {
    words =
      date === null ? t("institution.lapsedUndated") : t("institution.lapsed", { plan, date });
  }
  const email = <SupportLink desk="institutions" />;
  return (
    <Banner tone="warning">
      {words} <FormattedMessage id="institution.renew" values={{ email }} />
    </Banner>
  );
}

function Seats({ seats, now }: { seats: InstitutionSeats; now: Date }) {
  const t = useT();
  const intl = useIntl();
  const activated = seats.seats_redeemed;
  const unused = Math.max(0, seats.seats_purchased - activated);
  const keysWork = standingOf(seats, now) === "active";
  return (
    <section className="eulen-settings-section" aria-labelledby="eulen-institution-seats">
      <h2 className="eulen-settings-heading" id="eulen-institution-seats">
        {t("institution.seats")}
      </h2>
      <SplitBar
        title={t("institution.seats.summary", {
          activated: intl.formatNumber(activated),
          seats: intl.formatNumber(seats.seats_purchased),
        })}
        segments={[
          { id: "activated", label: t("institution.seats.activated"), value: activated, series: 1 },
          { id: "unused", label: t("institution.seats.unused"), value: unused, series: 2 },
        ]}
        formatQuantity={(count) => t("institution.seats.count", { count })}
        totalLabel={t("institution.seats.total")}
        empty={{ message: t("institution.seats.none") }}
      />
      {unused > 0 && keysWork ? (
        <div className="eulen-institution-keys">
          <h3 className="eulen-institution-subheading">{t("institution.keys")}</h3>
          <p className="eulen-institution-line">{t("institution.keys.how")}</p>
          <p className="eulen-institution-link">
            <code dir="ltr">{EXAMPLE_LINK}</code>
            <span className="eulen-institution-caption">{t("institution.keys.example")}</span>
          </p>
          <p className="eulen-institution-line">
            <FormattedMessage
              id="institution.keys.once"
              values={{ email: <SupportLink desk="institutions" /> }}
            />
          </p>
        </div>
      ) : null}
    </section>
  );
}

/**
 * Export (36-institution.md §5, I10): the seats in use as a CSV file the backend makes and records. A
 * secondary action beside the table's search, never the page's primary one. Pending on the control;
 * done is the browser's download and a toast; a failure is a toast with Try again and the reference;
 * offline, it waits with a reason; refused, the account is read again, as the page's reads do.
 */
function ExportStudents() {
  const t = useT();
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const online = useOnline();
  const noteId = useId();
  const [busy, setBusy] = useState(false);
  // The toast's Try again calls `run` too, outside the button's own pending and offline guards.
  const inFlight = useRef(false);

  const run = () => {
    if (inFlight.current || !navigator.onLine) return;
    inFlight.current = true;
    setBusy(true);
    fetchStudentsFile(client)
      .then((file) => {
        saveBlob(file, studentsFileName(new Date()));
        toast({ id: "institution-export", status: "success", title: t("institution.export.done") });
      })
      .catch((error: unknown) => {
        if (isRefused(error)) {
          void queryClient.invalidateQueries({ queryKey: ME_KEY });
          return;
        }
        toast(failureToast(error, intl, t("institution.export.failed"), run, "institution-export"));
      })
      .finally(() => {
        inFlight.current = false;
        setBusy(false);
      });
  };

  return (
    <div className="eulen-institution-export">
      {online ? null : (
        <p className="eulen-institution-export-note" id={noteId}>
          {t("institution.export.offline")}
        </p>
      )}
      <Button
        variant="outline"
        size="sm"
        leadingIcon={<Download strokeWidth={2} />}
        loading={busy}
        loadingLabel={t("institution.export.busy")}
        disabled={!online}
        focusableWhenDisabled={!online}
        {...(online ? {} : { "aria-describedby": noteId })}
        onClick={run}
      >
        {t("institution.export")}
      </Button>
    </div>
  );
}

function Students({
  seats,
  usage,
  usageFailed,
  onRetryUsage,
}: {
  seats: InstitutionSeats;
  usage: InstitutionUsage | undefined;
  usageFailed: boolean;
  onRetryUsage: () => void;
}) {
  const t = useT();
  const columns = useColumns();
  const rows = useMemo(() => holderRows(seats, usage), [seats, usage]);
  const visibility = useMemo(
    () => (usage === undefined ? { actions: false, credits: false } : {}),
    [usage],
  );
  return (
    <section className="eulen-settings-section" aria-labelledby="eulen-institution-students">
      <h2 className="eulen-settings-heading" id="eulen-institution-students">
        {t("institution.students")}
      </h2>
      {usageFailed ? (
        <Banner
          tone="warning"
          action={
            <Button variant="outline" size="sm" onClick={onRetryUsage}>
              {t("chat.tryAgain")}
            </Button>
          }
        >
          {t("institution.usageFailed")}
        </Banner>
      ) : null}
      {usage === undefined ? null : (
        <>
          <Facts
            layout="figures"
            facts={[
              { id: "actions", label: t("institution.actions"), value: usage.total_actions },
              {
                id: "credits",
                label: t("institution.credits"),
                value: Number(usage.total_credits_spent),
                format: CREDITS,
              },
            ]}
          />
          <p className="eulen-institution-caption">{t("institution.actions.hint")}</p>
        </>
      )}
      <DataTable
        data={rows}
        columns={columns}
        getRowId={(row) => row.seatId}
        label={t("institution.table")}
        search
        {...(rows.length === 0 ? {} : { renderToolbar: () => <ExportStudents /> })}
        defaultSorting={BY_EMAIL}
        columnVisibility={visibility}
        {...(rows.length > PAGE_SIZE
          ? { pagination: { pageSize: PAGE_SIZE, pageSizes: [20, 50, 100] } }
          : {})}
        empty={{
          title: t("institution.empty.title"),
          description: t("institution.empty.description"),
        }}
      />
    </section>
  );
}

function Institution() {
  const t = useT();
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const online = useOnline();
  const me = useMe();
  const admin = me.data?.institution_admin === true;
  const [now] = useState(() => new Date());

  const seats = useQuery({
    queryKey: SEATS_KEY,
    queryFn: ({ signal }) => fetchSeats(client, signal),
    enabled: admin,
    staleTime: FRESH_MS,
    refetchOnWindowFocus: true,
  });
  const usage = useQuery({
    queryKey: INSTITUTION_USAGE_KEY,
    queryFn: ({ signal }) => fetchUsage(client, signal),
    enabled: admin,
    staleTime: FRESH_MS,
    refetchOnWindowFocus: true,
  });

  // Refused although the account said it was the admin: it was changed since. Read the account again.
  const refused = isRefused(seats.error) || isRefused(usage.error);
  useEffect(() => {
    if (refused) void queryClient.invalidateQueries({ queryKey: ME_KEY });
  }, [refused, queryClient]);

  if (me.data === undefined) {
    if (!me.isError) return <Loading />;
    const error = me.error;
    const offline = !online || (error instanceof ApiError && error.kind === "network");
    return (
      <Page>
        <StateMessage
          tone={offline ? "unavailable" : "failure"}
          headingLevel={2}
          title={t(offline ? "institution.offlineEmpty" : "institution.failed")}
          reference={!offline && error instanceof ApiError ? error.correlationId : null}
          action={
            offline ? undefined : (
              <Button variant="outline" onClick={() => void me.refetch()}>
                {t("chat.tryAgain")}
              </Button>
            )
          }
        />
      </Page>
    );
  }
  if (!admin || refused) {
    return (
      <Page>
        <NotAdmin />
      </Page>
    );
  }

  const data = seats.data;
  if (data === undefined) {
    if (seats.isError) {
      const error = seats.error;
      const offline = !online || (error instanceof ApiError && error.kind === "network");
      return (
        <Page>
          <StateMessage
            tone={offline ? "unavailable" : "failure"}
            headingLevel={2}
            title={t(offline ? "institution.offlineEmpty" : "institution.failed")}
            reference={!offline && error instanceof ApiError ? error.correlationId : null}
            action={
              offline ? undefined : (
                <Button variant="outline" onClick={() => void seats.refetch()}>
                  {t("chat.tryAgain")}
                </Button>
              )
            }
          />
        </Page>
      );
    }
    return <Loading />;
  }

  const plan = planName(intl, data.tier);
  const date = longDate(intl, data.paid_through);
  const usageFailed = usage.isError && usage.data === undefined;
  return (
    <Page>
      {online ? null : <Banner tone="info">{t("institution.offline")}</Banner>}
      <div className="eulen-institution-head">
        {/* The heading keeps the page's direction; the name, in its own script, is isolated. */}
        <h2 className="eulen-institution-name">
          <bdi>{data.institution_name}</bdi>
        </h2>
        <p className="eulen-page-lead">
          {date === null
            ? t("institution.leadUndated", { plan, seats: data.seats_purchased })
            : t("institution.lead", { plan, seats: data.seats_purchased, date })}
        </p>
      </div>
      <Standing seats={data} now={now} />
      <p className="eulen-institution-line">{t("institution.privacy")}</p>
      <Seats seats={data} now={now} />
      <Students
        seats={data}
        usage={usage.data}
        usageFailed={usageFailed}
        onRetryUsage={() => void usage.refetch()}
      />
      <p className="eulen-institution-line">
        <FormattedMessage
          id="institution.admin"
          values={{ email: <SupportLink desk="institutions" /> }}
        />
      </p>
    </Page>
  );
}

/** `/institution` (36-institution.md §5): the designated admin's page; anyone else is told what it is. */
export function InstitutionScreen() {
  return (
    <InstitutionI18n>
      <Institution />
    </InstitutionI18n>
  );
}
