import { ArrowLeft, Check, X } from "lucide-react";
import { useIntl } from "react-intl";
import { Button, ButtonLink } from "../../components/button";
import { Placeholder } from "../../components/placeholder";
import { StateMessage } from "../../components/state-message";
import { ApiError } from "../../lib/api";
import { useRouterAnchor } from "../chat/anchor";
import type { Card, CardResult } from "./api";
import { CardsI18n } from "./CardsI18n";
import { CardText } from "./CardText";
import { CardWhy } from "./CardWhy";
import { moment } from "./format";
import { useGoOver } from "./goOver";
import { useAttempt, useCards, useSet } from "./queries";
import { scopeWords, useClock, useT } from "./words";
import "./cards.css";

/** One card as it went in the session: the verdict in words beside its icon, never color alone. */
function ResultItem({ result, card }: { result: CardResult; card: Card }) {
  const t = useT();
  const verdict = result.correct
    ? t(result.self_graded ? "cards.attempt.byYou" : "cards.attempt.right")
    : t("cards.attempt.missed");
  return (
    <li className="eulen-cards-card">
      <CardText text={card.prompt} />
      <p className="eulen-cards-verdict" data-tone={result.correct ? "right" : "missed"}>
        {result.correct ? (
          <Check strokeWidth={2} aria-hidden="true" />
        ) : (
          <X strokeWidth={2} aria-hidden="true" />
        )}
        <span>{verdict}</span>
        {result.confident === false ? (
          <span className="eulen-cards-muted">{t("cards.attempt.guessed")}</span>
        ) : null}
      </p>
      <dl className="eulen-cards-card-part">
        {result.answer === null ? null : (
          <>
            <dt className="eulen-cards-label">{t("cards.study.yourAnswer")}</dt>
            <dd dir="auto">{result.answer}</dd>
          </>
        )}
        <dt className="eulen-cards-label">{t("cards.study.rightAnswer")}</dt>
        <dd>
          <CardText text={card.answer} />
        </dd>
      </dl>
      <CardWhy card={card} />
    </li>
  );
}

function AttemptPage({ setId, attemptId }: { setId: string; attemptId: string }) {
  const t = useT();
  const intl = useIntl();
  const renderLink = useRouterAnchor();
  const { timeZone } = useClock();
  const attempt = useAttempt(setId, attemptId);
  const cards = useCards(setId);
  const set = useSet(setId).data;
  const goOver = useGoOver();

  const back = (
    <ButtonLink
      href={`/cards/${setId}`}
      render={renderLink}
      variant="ghost"
      size="sm"
      leadingIcon={<ArrowLeft strokeWidth={2} className="eulen-icon-directional" />}
      className="eulen-cards-back"
    >
      {t("cards.attempt.back")}
    </ButtonLink>
  );

  const failed = attempt.isError ? attempt.error : cards.isError ? cards.error : null;
  let body;
  if (failed !== null) {
    const missing = failed instanceof ApiError && failed.code === "not_found";
    body = missing ? (
      <StateMessage
        tone="unavailable"
        title={t("cards.attempt.missing.title")}
        headingLevel={2}
        action={
          <ButtonLink href={`/cards/${setId}`} render={renderLink} variant="outline">
            {t("cards.attempt.back")}
          </ButtonLink>
        }
      />
    ) : (
      <StateMessage
        tone="failure"
        title={t("cards.attempt.failed.title")}
        reference={failed instanceof ApiError ? failed.correlationId : null}
        headingLevel={2}
        action={
          <Button
            variant="outline"
            onClick={() => {
              if (attempt.isError) void attempt.refetch();
              if (cards.isError) void cards.refetch();
            }}
          >
            {t("cards.tryAgain")}
          </Button>
        }
      />
    );
  } else if (attempt.data === undefined || cards.data === undefined) {
    body = <Placeholder variant="lines" count={6} />;
  } else {
    const session = attempt.data;
    const byId = new Map(cards.data.map((card) => [card.id, card]));
    const misses = session.results.flatMap((result) => {
      const card = byId.get(result.card_id);
      return result.correct || card === undefined ? [] : [{ card, answer: result.answer }];
    });
    const missed = misses.length;
    body = (
      <article className="eulen-cards-set" aria-labelledby="eulen-cards-attempt-title">
        <header className="eulen-cards-heading">
          <h2 className="eulen-cards-title" id="eulen-cards-attempt-title">
            {t("cards.attempt.title", { date: moment(intl, session.created_at, timeZone) })}
          </h2>
          <p className="eulen-cards-muted">
            {[
              t("cards.summary.score", { score: session.score, total: session.total }),
              scopeWords(t, session.scope),
            ]
              .filter((part) => part !== null)
              .join(" · ")}
          </p>
        </header>
        {missed === 0 ? null : (
          <div className="eulen-cards-actions">
            <ButtonLink
              href={`/cards/${setId}/study?scope=retake&attempt=${session.id}`}
              render={renderLink}
              variant="primary"
            >
              {t("cards.summary.retake", { count: missed })}
            </ButtonLink>
            {/* It names the set and carries its course, so it waits for the set. */}
            {set === undefined ? null : (
              <Button variant="outline" onClick={() => goOver(set.title, misses, set.course_id)}>
                {t("cards.goOver.action")}
              </Button>
            )}
          </div>
        )}
        <ol className="eulen-cards-list">
          {/* A card taken out of its set takes its results with it, so only a list read before that
              can still name one. */}
          {session.results.flatMap((result) => {
            const card = byId.get(result.card_id);
            return card === undefined
              ? []
              : [<ResultItem key={result.card_id} result={result} card={card} />];
          })}
        </ol>
      </article>
    );
  }

  return (
    <div className="eulen-settings-page eulen-cards-page">
      <div className="eulen-cards-column">
        {back}
        {body}
      </div>
    </div>
  );
}

/** `/cards/$setId/attempts/$attemptId` (29-flashcards.md §4.6): one past session, card by card. */
export function AttemptScreen({ setId, attemptId }: { setId: string; attemptId: string }) {
  return (
    <CardsI18n>
      <AttemptPage setId={setId} attemptId={attemptId} />
    </CardsI18n>
  );
}
