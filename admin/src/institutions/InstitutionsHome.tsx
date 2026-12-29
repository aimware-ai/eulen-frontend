import { useQuery } from "@tanstack/react-query";
import { ButtonLink } from "../../../src/components/button";
import { StateMessage } from "../../../src/components/state-message";
import { RouterAnchor, useRouterAnchor } from "../../../src/features/chat/anchor";
import { cue, soundInput } from "../../../src/lib/sound/sound";
import { PerchedEulen } from "../components/perch";
import { Loading, Problem } from "../components/states";
import { useDates } from "../lib/dates";
import { institutionsQuery } from "../lib/queries";
import { useT } from "../lib/t";
import { SeatHall } from "./SeatHall";
import "./institutions-home.css";

/** Every institution as its hall (docs/design/56-admin.md §6), the fullest picture of each at a glance. */
export function InstitutionsHome() {
  const t = useT();
  const dates = useDates();
  const renderLink = useRouterAnchor();
  const institutions = useQuery(institutionsQuery);
  if (institutions.data === undefined) {
    return institutions.isError ? (
      <Problem error={institutions.error} onRetry={() => void institutions.refetch()} />
    ) : (
      <Loading label="institutions.loading" />
    );
  }
  const open = (
    <ButtonLink href="/institutions/new" variant="primary" render={renderLink}>
      {t("institutions.open")}
    </ButtonLink>
  );
  if (institutions.data.length === 0) {
    return (
      <StateMessage
        tone="empty"
        character="waiting"
        title={t("institutions.empty")}
        description={t("institutions.emptyNote")}
        action={open}
      />
    );
  }
  const seats = institutions.data.reduce((sum, institution) => sum + institution.seats, 0);
  const taken = institutions.data.reduce((sum, { seats_redeemed }) => sum + seats_redeemed, 0);
  return (
    <div className="admin-halls">
      <div className="admin-halls-head">
        <p className="admin-halls-sum">
          {t("institutions.sum", { institutions: institutions.data.length, seats, taken })}
        </p>
        <PerchedEulen />
        {open}
      </div>
      <ul className="admin-halls-grid">
        {institutions.data.map((institution) => {
          const lapsed = institution.status === "lapsed";
          return (
            <li key={institution.institution_id}>
              <RouterAnchor
                className="admin-halls-item"
                href={`/institutions/${encodeURIComponent(institution.institution_id)}`}
                onClick={(event) =>
                  cue("navigate", { emphasis: "subtle", input: soundInput(event) })
                }
              >
                <SeatHall
                  seats={institution.seats}
                  taken={institution.seats_redeemed}
                  lapsed={lapsed}
                  most={110}
                />
                <span className="admin-halls-words">
                  <bdi className="admin-halls-name">{institution.name}</bdi>
                  <span>
                    {t("institutions.taken", {
                      taken: institution.seats_redeemed,
                      seats: institution.seats,
                      plan: t(`tier.${institution.tier}`),
                    })}
                  </span>
                  <span>
                    {lapsed
                      ? t("institutions.lapsed")
                      : institution.paid_through === null
                        ? t("institutions.noTerm")
                        : t("institutions.until", { day: dates.day(institution.paid_through) })}
                  </span>
                </span>
              </RouterAnchor>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
