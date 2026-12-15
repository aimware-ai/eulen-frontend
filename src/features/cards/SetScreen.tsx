import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Ellipsis, FileDown, Trash2 } from "lucide-react";
import { useState } from "react";
import { type IntlShape, useIntl } from "react-intl";
import { Button, ButtonLink } from "../../components/button";
import { Disclosure } from "../../components/disclosure";
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownSeparator,
  DropdownTrigger,
} from "../../components/dropdown";
import { ConfirmModal } from "../../components/modal";
import { Placeholder } from "../../components/placeholder";
import { StateMessage } from "../../components/state-message";
import { Tabs, TabsList, TabsPanel, TabsTab } from "../../components/tabs";
import { toast } from "../../components/toast/toast";
import { Tooltip } from "../../components/tooltip";
import { ApiError, useApiClient } from "../../lib/api";
import { useRouterAnchor } from "../chat/anchor";
import { failureToast } from "../chat/failures";
import { useFollowedExport } from "../exports/follow";
import { fetchItem } from "../library/api";
import { itemKey } from "../library/queries";
import { type CardSet, deleteSet, type SetSource } from "./api";
import { CardsI18n } from "./CardsI18n";
import { CardText } from "./CardText";
import { day, moment, when } from "./format";
import {
  attemptsKey,
  cardsKey,
  refreshCards,
  setKey,
  useAttempts,
  useCards,
  useSet,
} from "./queries";
import {
  cardStatusWords,
  type Clock,
  kindWords,
  scopeWords,
  type T,
  useClock,
  useT,
} from "./words";
import "./cards.css";

/** What a set was made from, linking there (29-flashcards.md §4.2); nothing for a set written by hand. */
function SourceLine({ source }: { source: SetSource }) {
  const t = useT();
  if (source.kind === "library_item") return <ItemSource id={source.id} />;
  if (source.kind === "message") {
    const words = t("cards.set.source.message");
    return (
      <p className="eulen-cards-muted">
        {source.thread_id === null ? (
          words
        ) : (
          // The conversation, opened at the answer the set was made from.
          <Link
            to="/chat/$threadId"
            params={{ threadId: source.thread_id }}
            search={{ at: source.id }}
          >
            {words}
          </Link>
        )}
      </p>
    );
  }
  if (source.kind === "document") {
    return <p className="eulen-cards-muted">{t("cards.set.source.document")}</p>;
  }
  return null;
}

/**
 * A Library item as a source: its title, read through the Library's own item (shared with its page),
 * linking to it; "a Library item" when it cannot be read, linked unless it is gone.
 */
function ItemSource({ id }: { id: string }) {
  const t = useT();
  const client = useApiClient();
  const item = useQuery({
    queryKey: itemKey(id),
    queryFn: ({ signal }) => fetchItem(client, id, signal),
  });
  if (item.isPending) return <Placeholder variant="lines" count={1} />;
  const gone = item.error instanceof ApiError && item.error.code === "not_found";
  const title = item.data?.title.trim() ?? "";
  const words =
    title === ""
      ? t("cards.set.source.itemUnknown")
      : // Isolated, so a title in the other direction cannot reorder the words around it.
        t("cards.set.source.item", { title: `⁨${title}⁩` });
  return (
    <p className="eulen-cards-muted">
      {gone ? (
        words
      ) : (
        <Link to="/library/$itemId" params={{ itemId: id }}>
          {words}
        </Link>
      )}
    </p>
  );
}

/**
 * The schedule in one line, only the parts that are true (§4.2): what is due, what has not been studied,
 * and, when nothing is due, when the soonest card comes back.
 */
function scheduleLine(t: T, intl: IntlShape, set: CardSet, clock: Clock): string {
  const parts: string[] = [];
  if (set.due_count > 0) parts.push(t("cards.schedule.due", { count: set.due_count }));
  if (set.new_count > 0) parts.push(t("cards.schedule.new", { count: set.new_count }));
  if (set.due_count === 0 && set.next_due_at !== null) {
    parts.push(
      t("cards.schedule.next", { when: when(intl, set.next_due_at, clock.now, clock.timeZone) }),
    );
  }
  return parts.join(" · ");
}

function CardsTab({ setId, clock }: { setId: string; clock: Clock }) {
  const t = useT();
  const intl = useIntl();
  const cards = useCards(setId);
  if (cards.isPending) return <Placeholder variant="lines" count={6} />;
  if (cards.isError) {
    return (
      <StateMessage
        tone="failure"
        title={t("cards.set.cardsFailed")}
        reference={cards.error instanceof ApiError ? cards.error.correlationId : null}
        headingLevel={3}
        action={
          <Button variant="outline" onClick={() => void cards.refetch()}>
            {t("cards.tryAgain")}
          </Button>
        }
      />
    );
  }
  return (
    <ol className="eulen-cards-list">
      {cards.data.map((card) => {
        const cardKind =
          card.kind === "multiple_choice"
            ? t("cards.cardKind.multiple_choice")
            : card.kind === "short_answer"
              ? t("cards.cardKind.short_answer")
              : null;
        return (
          <li key={card.id} className="eulen-cards-card">
            <CardText text={card.prompt} />
            {cardKind === null ? null : <p className="eulen-cards-muted">{cardKind}</p>}
            <dl className="eulen-cards-card-part">
              {card.choices === null || card.choices.length === 0 ? null : (
                <>
                  <dt className="eulen-cards-label">{t("cards.set.choices")}</dt>
                  <dd>
                    <ol className="eulen-cards-choices">
                      {card.choices.map((choice, index) => (
                        // A card's choices are fixed with the card, and may repeat words.
                        // oxlint-disable-next-line react/no-array-index-key
                        <li key={index}>
                          <CardText text={choice} />
                        </li>
                      ))}
                    </ol>
                  </dd>
                </>
              )}
              <dt className="eulen-cards-label">{t("cards.set.answer")}</dt>
              <dd>
                <CardText text={card.answer} />
              </dd>
            </dl>
            <p className="eulen-cards-muted">{cardStatusWords(t, intl, card, clock)}</p>
          </li>
        );
      })}
    </ol>
  );
}

function HistoryTab({ setId, timeZone }: { setId: string; timeZone: string | undefined }) {
  const t = useT();
  const intl = useIntl();
  const attempts = useAttempts(setId);
  if (attempts.isPending) return <Placeholder variant="lines" count={3} />;
  if (attempts.isError) {
    return (
      <StateMessage
        tone="failure"
        title={t("cards.history.failed")}
        reference={attempts.error instanceof ApiError ? attempts.error.correlationId : null}
        headingLevel={3}
        action={
          <Button variant="outline" onClick={() => void attempts.refetch()}>
            {t("cards.tryAgain")}
          </Button>
        }
      />
    );
  }
  if (attempts.data.length === 0)
    return <p className="eulen-cards-muted">{t("cards.history.empty")}</p>;
  return (
    <ul className="eulen-cards-list" aria-label={t("cards.history.label")}>
      {attempts.data.map((attempt) => (
        <li key={attempt.id} className="eulen-cards-row">
          <Link
            to="/cards/$setId/attempts/$attemptId"
            params={{ setId, attemptId: attempt.id }}
            className="eulen-cards-row-link"
          >
            <span className="eulen-cards-row-title">
              {t("cards.history.row", {
                date: moment(intl, attempt.created_at, timeZone),
                score: attempt.score,
                total: attempt.total,
              })}
            </span>
            {scopeWords(t, attempt.scope) === null ? null : (
              <span className="eulen-cards-row-details">{scopeWords(t, attempt.scope)}</span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** The set's menu (§4.2): Export as CSV, and Delete set behind a confirmation (F11). */
function SetMenu({ set, onDelete }: { set: CardSet; onDelete: () => void }) {
  const t = useT();
  const intl = useIntl();
  const follow = useFollowedExport(intl);
  const exportCsv = () =>
    follow({
      toastId: `cards-export-${set.id}`,
      body: { subject_kind: "card_set", subject_id: set.id, format: "csv" },
      words: {
        making: t("cards.exporting"),
        done: t("cards.export.done"),
        failed: t("cards.export.failed"),
        expired: t("cards.export.expired"),
        notMade: t("cards.export.notMade"),
        tryAgain: t("cards.tryAgain"),
      },
    });
  return (
    <Dropdown>
      <Tooltip label={intl.formatMessage({ id: "threadMenu.moreShort" })}>
        <DropdownTrigger
          variant="ghost"
          size="sm"
          iconOnly
          label={t("cards.set.menu", { title: `⁨${set.title}⁩` })}
        >
          <Ellipsis strokeWidth={2} />
        </DropdownTrigger>
      </Tooltip>
      <DropdownContent align="end" width="14rem">
        <DropdownItem icon={<FileDown strokeWidth={2} />} onClick={exportCsv}>
          {t("cards.export")}
        </DropdownItem>
        <DropdownSeparator />
        <DropdownItem icon={<Trash2 strokeWidth={2} />} variant="destructive" onClick={onDelete}>
          {t("cards.delete")}
        </DropdownItem>
      </DropdownContent>
    </Dropdown>
  );
}

function SetPage({ setId }: { setId: string }) {
  const t = useT();
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const renderLink = useRouterAnchor();
  const clock = useClock();
  const query = useSet(setId);
  const [confirming, setConfirming] = useState(false);

  const back = (
    <ButtonLink
      href="/cards"
      render={renderLink}
      variant="ghost"
      size="sm"
      leadingIcon={<ArrowLeft strokeWidth={2} className="eulen-icon-directional" />}
      className="eulen-cards-back"
    >
      {t("cards.set.back")}
    </ButtonLink>
  );

  const remove = async () => {
    try {
      await deleteSet(client, setId);
    } catch (error) {
      toast(failureToast(error, intl, t("cards.delete.failed"), null, `cards-delete-${setId}`));
      throw error;
    }
    // Gone: nothing of it is read again, and the list says so (B §5).
    for (const key of [
      setKey(setId),
      cardsKey(setId, false),
      cardsKey(setId, true),
      attemptsKey(setId),
    ]) {
      queryClient.removeQueries({ queryKey: key });
    }
    await navigate({ to: "/cards" });
    toast({ id: `cards-delete-${setId}`, status: "success", title: t("cards.deleted") });
    void refreshCards(queryClient);
  };

  let body;
  if (query.isPending) {
    body = <Placeholder variant="lines" count={4} />;
  } else if (query.isError) {
    const missing = query.error instanceof ApiError && query.error.code === "not_found";
    body = missing ? (
      <StateMessage
        tone="unavailable"
        title={t("cards.set.missing.title")}
        description={t("cards.set.missing.body")}
        headingLevel={2}
        action={
          <ButtonLink href="/cards" render={renderLink} variant="outline">
            {t("cards.set.missing.back")}
          </ButtonLink>
        }
      />
    ) : (
      <StateMessage
        tone="failure"
        title={t("cards.set.failed.title")}
        reference={query.error instanceof ApiError ? query.error.correlationId : null}
        headingLevel={2}
        action={
          <Button variant="outline" onClick={() => void query.refetch()}>
            {t("cards.tryAgain")}
          </Button>
        }
      />
    );
  } else {
    const set = query.data;
    const kind = kindWords(t, set.kind);
    const meta = [
      kind,
      t("cards.count", { count: set.card_count }),
      t("cards.created", { date: day(intl, set.created_at, clock.timeZone) }),
    ].filter((part) => part !== null);
    const schedule = scheduleLine(t, intl, set, clock);
    body = (
      <article className="eulen-cards-set" aria-labelledby="eulen-cards-set-title">
        <header className="eulen-cards-header">
          <div className="eulen-cards-heading">
            <h2 className="eulen-cards-title" id="eulen-cards-set-title" dir="auto">
              {set.title}
            </h2>
            <p className="eulen-cards-muted">{meta.join(" · ")}</p>
            {set.source === null ? null : <SourceLine source={set.source} />}
          </div>
          <SetMenu set={set} onDelete={() => setConfirming(true)} />
        </header>
        <div className="eulen-cards-actions">
          {set.due_count > 0 ? (
            <>
              <ButtonLink
                href={`/cards/${set.id}/study?scope=due`}
                render={renderLink}
                variant="primary"
              >
                {t("cards.set.reviewDue", { count: set.due_count })}
              </ButtonLink>
              <ButtonLink
                href={`/cards/${set.id}/study?scope=all`}
                render={renderLink}
                variant="outline"
              >
                {t("cards.set.studyAll")}
              </ButtonLink>
            </>
          ) : (
            <ButtonLink
              href={`/cards/${set.id}/study?scope=all`}
              render={renderLink}
              variant="primary"
            >
              {t("cards.set.study")}
            </ButtonLink>
          )}
        </div>
        <div className="eulen-cards-section">
          {schedule === "" ? null : <p className="eulen-cards-muted">{schedule}</p>}
          <Disclosure label={t("cards.set.how")}>
            <p className="eulen-cards-muted">{t("cards.set.howBody")}</p>
          </Disclosure>
        </div>
        <Tabs defaultValue="cards">
          <TabsList aria-label={t("cards.set.tabs.label")}>
            <TabsTab value="cards">{t("cards.set.tabs.cards")}</TabsTab>
            <TabsTab value="history">{t("cards.set.tabs.history")}</TabsTab>
          </TabsList>
          <TabsPanel value="cards">
            <CardsTab setId={set.id} clock={clock} />
          </TabsPanel>
          <TabsPanel value="history">
            <HistoryTab setId={set.id} timeZone={clock.timeZone} />
          </TabsPanel>
        </Tabs>
        <ConfirmModal
          open={confirming}
          onOpenChange={setConfirming}
          title={t("cards.delete.title", { title: `⁨${set.title}⁩` })}
          description={t("cards.delete.body", { count: set.card_count })}
          confirmLabel={t("cards.delete")}
          pendingLabel={t("cards.delete.pending")}
          onConfirm={remove}
        />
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

/** `/cards/$setId` (29-flashcards.md §4.2): one set, its schedule, its cards and its history. */
export function SetScreen({ setId }: { setId: string }) {
  return (
    <CardsI18n>
      <SetPage setId={setId} />
    </CardsI18n>
  );
}
