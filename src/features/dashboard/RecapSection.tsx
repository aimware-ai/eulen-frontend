import { useId } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import { Disclosure } from "../../components/disclosure";
import { Facts } from "../../components/facts";
import { Placeholder } from "../../components/placeholder";
import type { Recap } from "./api";
import { useRecaps } from "./queries";
import { weekWords } from "./recap-card";
import { ShareRecap } from "./ShareRecap";
import { useTranslate } from "./translate";

/** The latest week's recap, and every earlier one a step away (§6.5; D8, D23). */
export function RecapSection({ latest }: { latest: Recap }) {
  const t = useTranslate();
  return (
    <>
      <RecapWeek recap={latest} />
      <Disclosure label={t("dashboard.recap.earlier")}>
        <EarlierWeeks latest={latest.id} />
      </Disclosure>
    </>
  );
}

/** One week: the paragraph first, what it was written from one step away, and the week to share. */
function RecapWeek({ recap }: { recap: Recap }) {
  const t = useTranslate();
  const intl = useIntl();
  const facts = recap.facts;
  const dates = useId();
  return (
    <article className="eulen-dashboard-week" aria-labelledby={dates}>
      <div className="eulen-dashboard-recap">
        <p className="eulen-dashboard-muted" id={dates}>
          {weekWords(intl, recap.week_start, facts?.week_end ?? null)}
        </p>
        <p className="eulen-dashboard-recap-text" dir="auto" lang={recap.language ?? undefined}>
          {recap.summary}
        </p>
      </div>
      {facts === null ? null : (
        <>
          <Disclosure label={t("dashboard.recap.facts")}>
            <Facts
              className="eulen-dashboard-facts"
              facts={[
                {
                  id: "days",
                  label: t("dashboard.recap.daysStudied"),
                  value: t("dashboard.recap.daysStudied.value", {
                    days: facts.days_studied,
                    total: 7,
                  }),
                },
                facts.turns > 0 && {
                  id: "turns",
                  label: t("dashboard.recap.turns"),
                  value: facts.turns,
                },
                facts.cards_reviewed > 0 && {
                  id: "cards",
                  label: t("dashboard.recap.cards"),
                  value: facts.cards_reviewed,
                },
                facts.pages_read > 0 && {
                  id: "pages",
                  label: t("dashboard.recap.pages"),
                  value: facts.pages_read,
                },
                facts.streak_days > 0 && {
                  id: "streak",
                  label: t("dashboard.recap.streak"),
                  value: t("dashboard.streak.days", { days: facts.streak_days }),
                },
                facts.courses.length > 0 && {
                  id: "courses",
                  label: t("dashboard.recap.courses"),
                  value: <Items items={facts.courses} />,
                },
                facts.topics.length > 0 && {
                  id: "topics",
                  label: t("dashboard.recap.topics"),
                  value: <Items items={facts.topics} />,
                },
                facts.task_results.length > 0 && {
                  id: "findings",
                  label: t("dashboard.recap.findings"),
                  value: <Items items={facts.task_results} />,
                },
                facts.milestones.length > 0 && {
                  id: "milestones",
                  label: t("dashboard.recap.milestones"),
                  value: (
                    <Items
                      items={facts.milestones.map((days) => t("dashboard.streak.days", { days }))}
                    />
                  ),
                },
              ]}
            />
          </Disclosure>
          <div>
            <ShareRecap facts={facts} />
          </div>
        </>
      )}
    </article>
  );
}

/** Names a person or Eulen wrote (a thread's title, a task's words), each in its own direction. */
function Items({ items }: { items: readonly string[] }) {
  return (
    <ul className="eulen-dashboard-items">
      {items.map((item, index) => (
        // The same title can appear twice in a week; its place keeps the two apart.
        // oxlint-disable-next-line react/no-array-index-key
        <li key={`${index}-${item}`} dir="auto">
          {item}
        </li>
      ))}
    </ul>
  );
}

/** Every recap but the one already shown, latest first, read when it is opened. */
function EarlierWeeks({ latest }: { latest: string }) {
  const t = useTranslate();
  const recaps = useRecaps();
  if (recaps.data === undefined) {
    return recaps.isError ? (
      <Failed onRetry={() => void recaps.refetch()} />
    ) : (
      <>
        <output className="eulen-visually-hidden">{t("dashboard.recap.earlier.loading")}</output>
        <Placeholder variant="lines" count={3} />
      </>
    );
  }
  const earlier = recaps.data.pages.flatMap((page) => page.body).filter(({ id }) => id !== latest);
  return (
    <div className="eulen-dashboard-weeks">
      {earlier.length === 0 && !recaps.hasNextPage ? (
        <p className="eulen-dashboard-muted">{t("dashboard.recap.earlier.none")}</p>
      ) : null}
      {earlier.map((recap) => (
        <RecapWeek key={recap.id} recap={recap} />
      ))}
      {recaps.isFetchNextPageError ? (
        <Failed onRetry={() => void recaps.fetchNextPage()} />
      ) : recaps.hasNextPage ? (
        <div>
          <Button
            variant="outline"
            size="sm"
            loading={recaps.isFetchingNextPage}
            onClick={() => void recaps.fetchNextPage()}
          >
            {t("dashboard.recap.earlier.more")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function Failed({ onRetry }: { onRetry: () => void }) {
  const t = useTranslate();
  return (
    <div className="eulen-dashboard-inline-failure" role="alert">
      <p>{t("dashboard.recap.earlier.failed")}</p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        {t("chat.tryAgain")}
      </Button>
    </div>
  );
}
