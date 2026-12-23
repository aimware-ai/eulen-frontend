import { Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useRef } from "react";
import { useIntl } from "react-intl";
import { Badge } from "../../components/badge";
import { Button, ButtonLink } from "../../components/button";
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "../../components/card";
import { Placeholder } from "../../components/placeholder";
import { StateMessage } from "../../components/state-message";
import { ApiError } from "../../lib/api";
import { isolate } from "../../lib/i18n/isolate";
import { neighbourLink } from "../../lib/layout/neighbour";
import { useOnline } from "../../lib/network/online";
import { useRouterAnchor } from "../chat/anchor";
import type { CardSet } from "./api";
import { CardsI18n } from "./CardsI18n";
import {
  flatten,
  isMixed,
  useDue,
  useMissed,
  useNewCards,
  useSets,
  useStudySession,
} from "./queries";
import { SetMenu } from "./SetMenu";
import { type Clock, kindWords, setScheduleWords, useClock, useT } from "./words";
import "./cards.css";

/**
 * One set in the list: its title as the row's link, then its kind, its size and its schedule, and its
 * menu beside the link.
 */
function SetRow({ set, clock }: { set: CardSet; clock: Clock }) {
  const t = useT();
  const intl = useIntl();
  const row = useRef<HTMLLIElement>(null);
  const kind = kindWords(t, set.kind);
  return (
    <li ref={row} className="eulen-cards-row" data-menu="">
      <Link to="/cards/$setId" params={{ setId: set.id }} className="eulen-cards-row-link">
        <span className="eulen-cards-row-title" dir="auto">
          {set.title}
        </span>
        <span className="eulen-cards-row-details">
          {/* One line of facts, parted as the set's page and the Library's rows part theirs, so they
              read apart and not as one phrase. */}
          <span>
            {[
              kind,
              t("cards.count", { count: set.card_count }),
              ...setScheduleWords(t, intl, set, clock),
            ].join(" · ")}
          </span>
          {set.due_count > 0 ? (
            // Words in the badge, never its color alone (29-flashcards.md §4.1).
            <Badge variant="info" size="sm">
              {t("cards.schedule.due", { count: set.due_count })}
            </Badge>
          ) : null}
        </span>
      </Link>
      <SetMenu
        set={set}
        // The set after it, else the one before, else (the list emptied) the way to a new one.
        focusAfterDelete={() =>
          neighbourLink(row.current) ??
          row.current
            ?.closest(".eulen-cards-column")
            ?.querySelector<HTMLElement>(".eulen-cards-toolbar a") ??
          null
        }
      />
    </li>
  );
}

/**
 * What is due across every set, when anything is (B9): the backend's count, and the way into a review
 * that mixes the sets together (F9), with how many cards have not been studied yet beside it. With
 * nothing due, those lead, with the way to start them. Absent otherwise, with no praise for either.
 */
function DueCard() {
  const t = useT();
  const renderLink = useRouterAnchor();
  const due = useDue().data;
  const fresh = useNewCards();
  if (due === undefined) return null;
  if (due.total_due === 0) {
    if (fresh === null) return null;
    return (
      <Card className="eulen-cards-due">
        <CardHeader>
          {/* oxlint-disable-next-line jsx-a11y/heading-has-content -- CardTitle fills the heading with its children. */}
          <CardTitle render={<h2 />}>{t("cards.new.title", { count: fresh.count })}</CardTitle>
          <CardDescription>
            {t("cards.new.body", { title: isolate(fresh.set.title) })}
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <ButtonLink
            href={`/cards/${fresh.set.id}/study?scope=all`}
            render={renderLink}
            variant="outline"
          >
            {t("cards.new.start")}
          </ButtonLink>
        </CardFooter>
      </Card>
    );
  }
  return (
    <Card className="eulen-cards-due">
      <CardHeader>
        {/* oxlint-disable-next-line jsx-a11y/heading-has-content -- CardTitle fills the heading with its children. */}
        <CardTitle render={<h2 />}>{t("cards.due.title", { count: due.total_due })}</CardTitle>
        <CardDescription>{t("cards.due.body")}</CardDescription>
        {due.total_new > 0 ? (
          <CardDescription>{t("cards.new.title", { count: due.total_new })}</CardDescription>
        ) : null}
      </CardHeader>
      <CardFooter>
        <ButtonLink href="/cards/review" render={renderLink} variant="outline">
          {t("cards.due.review")}
        </ButtonLink>
      </CardFooter>
    </Card>
  );
}

/**
 * The cards last answered wrong, whenever each is next due (29-flashcards.md §4.9): how many, and going
 * over them. A card leaves as soon as it is answered right; with none, nothing is said.
 */
function MissedLine() {
  const t = useT();
  const renderLink = useRouterAnchor();
  const count = useMissed().data?.total ?? 0;
  if (count === 0) return null;
  return (
    <div className="eulen-cards-line">
      <span>{t("cards.missed.title", { count })}</span>
      <ButtonLink href="/cards/review?missed=true" render={renderLink} variant="outline" size="sm">
        {t("cards.missed.review")}
      </ButtonLink>
    </div>
  );
}

/**
 * One session across exams, what is due, what was missed and the page left open (46-courses.md §6), for
 * a student with a few minutes and more than one thing to do with them.
 */
function SessionLine() {
  const t = useT();
  const renderLink = useRouterAnchor();
  const session = useStudySession().data;
  if (session === undefined || !isMixed(session)) return null;
  return (
    <div className="eulen-cards-line">
      <span>{t("cards.session.offer")}</span>
      <ButtonLink href="/cards/review?session=true" render={renderLink} variant="outline" size="sm">
        {t("cards.session.start")}
      </ButtonLink>
    </div>
  );
}

function Sets() {
  const t = useT();
  const renderLink = useRouterAnchor();
  const online = useOnline();
  const clock = useClock();
  const query = useSets();
  const sets = flatten(query.data);

  let body;
  if (query.isPending) {
    body = <Placeholder variant="rows" count={6} />;
  } else if (query.isError && query.data === undefined) {
    body = (
      <StateMessage
        tone="failure"
        title={t("cards.failed.title")}
        reference={query.error instanceof ApiError ? query.error.correlationId : null}
        headingLevel={2}
        action={
          <Button variant="outline" onClick={() => void query.refetch()}>
            {t("cards.tryAgain")}
          </Button>
        }
      />
    );
  } else if (sets.length === 0 && !query.hasNextPage) {
    body = (
      <StateMessage
        tone="empty"
        character="idle"
        title={t("cards.empty.title")}
        description={t("cards.empty.body")}
        headingLevel={2}
      />
    );
  } else {
    body = (
      <>
        <ul className="eulen-cards-list" aria-label={t("cards.list.label")}>
          {sets.map((set) => (
            <SetRow key={set.id} set={set} clock={clock} />
          ))}
        </ul>
        {query.isFetchNextPageError ? (
          <div className="eulen-cards-more" role="alert">
            <span>{t("cards.moreFailed")}</span>
            <Button variant="outline" size="sm" onClick={() => void query.fetchNextPage()}>
              {t("cards.tryAgain")}
            </Button>
          </div>
        ) : query.hasNextPage ? (
          <Button
            variant="outline"
            className="eulen-cards-more-button"
            loading={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
          >
            {t("cards.more")}
          </Button>
        ) : null}
      </>
    );
  }

  return (
    <div className="eulen-settings-page eulen-cards-page">
      <div className="eulen-cards-column">
        <div className="eulen-cards-toolbar">
          <ButtonLink
            href="/cards/new"
            render={renderLink}
            variant="primary"
            leadingIcon={<Plus strokeWidth={2} />}
          >
            {t("cards.new")}
          </ButtonLink>
        </div>
        {online ? null : <output className="eulen-cards-offline">{t("cards.offline")}</output>}
        <DueCard />
        <MissedLine />
        <SessionLine />
        {body}
      </div>
    </div>
  );
}

/** `/cards` (29-flashcards.md §4.1): the student's sets, newest first, and what is due across them. */
export function CardsScreen() {
  return (
    <CardsI18n>
      <Sets />
    </CardsI18n>
  );
}
