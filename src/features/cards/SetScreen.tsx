import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Ellipsis, MessageSquareText, Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useRef, useState } from "react";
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
import { SearchField } from "../../components/search-field";
import { RetractedBadge } from "../../components/source/Retracted";
import { StateMessage } from "../../components/state-message";
import { Tabs, TabsList, TabsPanel, TabsTab } from "../../components/tabs";
import { toast } from "../../components/toast/toast";
import { ApiError, readFailure, useApiClient } from "../../lib/api";
import { isolate } from "../../lib/i18n/isolate";
import { matchesAll } from "../../lib/text/fold";
import { useRouterAnchor } from "../chat/anchor";
import { failureToast } from "../chat/failures";
import { fetchItem } from "../library/api";
import { itemKey } from "../library/queries";
import { type Card, type CardSet, MAX_WRITTEN_CARDS, removeCard, type SetSource } from "./api";
import { useAskAboutCard } from "./asking";
import { CardDialog } from "./CardDialog";
import { CardsI18n } from "./CardsI18n";
import { CardText } from "./CardText";
import { CardWhy } from "./CardWhy";
import { day, moment } from "./format";
import { refreshCards, useAttempts, useCards, useSet } from "./queries";
import { SetMenu } from "./SetMenu";
import {
  cardStatusWords,
  type Clock,
  kindWords,
  scopeWords,
  setScheduleWords,
  type T,
  useClock,
  useT,
} from "./words";
import "./cards.css";

/** What a set was made from, linking there (29-flashcards.md §4.2); nothing for a set written by hand. */
function SourceLine({ source }: { source: SetSource }) {
  const t = useT();
  if (source.kind === "library_item") return <ItemSource source={source} />;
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
  if (source.kind === "thread") {
    return (
      <p className="eulen-cards-muted">
        <Link to="/chat/$threadId" params={{ threadId: source.thread_id ?? source.id }}>
          {t("cards.set.source.thread")}
        </Link>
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
function ItemSource({ source }: { source: SetSource }) {
  const t = useT();
  const { id, first_page: first, last_page: last } = source;
  const client = useApiClient();
  const item = useQuery({
    queryKey: itemKey(id),
    queryFn: ({ signal }) => fetchItem(client, id, signal),
  });
  if (item.isPending) return <Placeholder variant="lines" count={1} />;
  const gone = item.error instanceof ApiError && item.error.code === "not_found";
  const title = item.data?.title.trim() ?? "";
  const pages =
    first === null || last === null
      ? null
      : first === last
        ? t("cards.set.source.page", { page: first })
        : t("cards.set.source.pages", { from: first, to: last });
  const words = [
    title === ""
      ? t("cards.set.source.itemUnknown")
      : // Isolated, so a title in the other direction cannot reorder the words around it.
        t("cards.set.source.item", { title: isolate(title) }),
    ...(pages === null ? [] : [pages]),
  ].join(" · ");
  return (
    <p className="eulen-cards-muted">
      {gone ? (
        words
      ) : (
        <Link to="/library/$itemId" params={{ itemId: id }}>
          {words}
        </Link>
      )}
      {source.source_retracted ? (
        <>
          {" "}
          <RetractedBadge />
        </>
      ) : null}
    </p>
  );
}

/** The schedule in one line (§4.2): what is due, then the rest of what is true of it. */
function scheduleLine(t: T, intl: IntlShape, set: CardSet, clock: Clock): string {
  return [
    ...(set.due_count > 0 ? [t("cards.schedule.due", { count: set.due_count })] : []),
    ...setScheduleWords(t, intl, set, clock),
  ].join(" · ");
}

/** One card's menu: change it, ask Eulen about it, or take it out, which is asked about first. */
function CardMenu({
  setId,
  card,
  n,
  only,
}: {
  setId: string;
  card: Card;
  n: number;
  /** The set's only card, which goes with the set and never alone. */
  only: boolean;
}) {
  const t = useT();
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const ask = useAskAboutCard();
  const trigger = useRef<HTMLButtonElement>(null);
  const focusAfter = useRef<HTMLElement | null>(null);
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState(false);

  const remove = async () => {
    // Found now: the card's neighbours cannot be read from it once it has left the list.
    const row = trigger.current?.closest("li");
    const beside = row?.nextElementSibling ?? row?.previousElementSibling;
    // The last term a search matched leaves none beside it: the search takes focus.
    focusAfter.current =
      beside?.querySelector<HTMLElement>("button") ??
      row?.closest(".eulen-cards-section")?.querySelector<HTMLElement>("input") ??
      null;
    try {
      await removeCard(client, setId, card.id);
    } catch (error) {
      // Already removed, in another tab perhaps: what was asked for is so.
      if (!(error instanceof ApiError && error.code === "not_found")) {
        focusAfter.current = trigger.current;
        toast(failureToast(error, intl, t("cards.card.removeFailed"), null, "cards-card-removed"));
        throw error;
      }
    }
    toast({ id: "cards-card-removed", status: "success", title: t("cards.card.removed") });
    void refreshCards(queryClient);
  };

  return (
    <>
      <Dropdown>
        <DropdownTrigger
          ref={trigger}
          variant="ghost"
          size="sm"
          iconOnly
          label={t("cards.card.menu", { n })}
        >
          <Ellipsis strokeWidth={2} />
        </DropdownTrigger>
        <DropdownContent align="end" width="14rem">
          <DropdownItem icon={<Pencil strokeWidth={2} />} onClick={() => setEditing(true)}>
            {t("cards.card.edit")}
          </DropdownItem>
          <DropdownItem icon={<MessageSquareText strokeWidth={2} />} onClick={() => ask(card)}>
            {t("cards.ask")}
          </DropdownItem>
          {only ? null : (
            <>
              <DropdownSeparator />
              <DropdownItem
                icon={<Trash2 strokeWidth={2} />}
                variant="destructive"
                onClick={() => setRemoving(true)}
              >
                {t("cards.card.remove")}
              </DropdownItem>
            </>
          )}
        </DropdownContent>
      </Dropdown>
      {editing ? (
        <CardDialog
          setId={setId}
          card={card}
          onClose={() => setEditing(false)}
          finalFocus={trigger}
        />
      ) : null}
      <ConfirmModal
        open={removing}
        onOpenChange={setRemoving}
        title={t("cards.card.remove.title")}
        description={t("cards.card.remove.body", { prompt: isolate(shortened(card.prompt)) })}
        confirmLabel={t("cards.card.remove")}
        pendingLabel={t("cards.card.remove.pending")}
        onConfirm={remove}
        finalFocus={focusAfter}
      />
    </>
  );
}

/** How much of a card's question names it in a sentence. */
const NAMED_BY = 80;

function shortened(text: string): string {
  const letters = Array.from(text.replace(/\s+/g, " ").trim());
  return letters.length <= NAMED_BY ? letters.join("") : `${letters.slice(0, NAMED_BY).join("")}…`;
}

function CardsTab({ set, clock }: { set: CardSet; clock: Clock }) {
  const t = useT();
  const intl = useIntl();
  const setId = set.id;
  const cards = useCards(setId);
  const terms = set.kind === "terms";
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const add = useRef<HTMLButtonElement>(null);
  // A set of key terms is a glossary: in the order of the alphabet, and searched.
  const listed = useMemo(() => {
    const all = cards.data ?? [];
    if (!terms) return all;
    const order = new Intl.Collator(intl.locale, { sensitivity: "base", numeric: true });
    return all
      .filter((card) => matchesAll(query, [card.prompt, card.answer]))
      .toSorted((a, b) => order.compare(a.prompt, b.prompt));
  }, [cards.data, terms, query, intl.locale]);
  const failure = readFailure(cards);
  if (failure !== null) {
    return (
      <StateMessage
        tone="failure"
        title={t("cards.set.cardsFailed")}
        reference={failure instanceof ApiError ? failure.correlationId : null}
        headingLevel={3}
        action={
          <Button variant="outline" onClick={() => void cards.refetch()}>
            {t("cards.tryAgain")}
          </Button>
        }
      />
    );
  }
  if (cards.data === undefined) return <Placeholder variant="lines" count={6} />;
  return (
    <div className="eulen-cards-section">
      {terms ? (
        <SearchField
          label={t("cards.terms.find")}
          value={query}
          onValueChange={setQuery}
          maxLength={200}
        />
      ) : null}
      {listed.length === 0 ? (
        <output className="eulen-cards-muted">
          {t("cards.terms.none", { query: isolate(query.trim()) })}
        </output>
      ) : (
        <ol className="eulen-cards-list">
          {listed.map((card, index) => {
            const cardKind =
              card.kind === "multiple_choice"
                ? t("cards.cardKind.multiple_choice")
                : card.kind === "short_answer"
                  ? t("cards.cardKind.short_answer")
                  : null;
            return (
              <li key={card.id} className="eulen-cards-card" data-menu="">
                <div className="eulen-cards-card-body">
                  <CardText
                    text={card.prompt}
                    {...(terms ? { className: "eulen-cards-term" } : {})}
                  />
                  {cardKind === null ? null : <p className="eulen-cards-muted">{cardKind}</p>}
                  <dl className="eulen-cards-card-part">
                    {card.choices === null || card.choices.length === 0 ? null : (
                      <>
                        <dt className="eulen-cards-label">{t("cards.set.choices")}</dt>
                        <dd>
                          <ol className="eulen-cards-choices">
                            {card.choices.map((choice, at) => (
                              // A card's choices keep their places, and may repeat words.
                              // oxlint-disable-next-line react/no-array-index-key
                              <li key={at}>
                                <CardText text={choice} />
                              </li>
                            ))}
                          </ol>
                        </dd>
                      </>
                    )}
                    <dt className={terms ? "eulen-visually-hidden" : "eulen-cards-label"}>
                      {t("cards.set.answer")}
                    </dt>
                    <dd>
                      <CardText text={card.answer} />
                    </dd>
                  </dl>
                  <CardWhy card={card} />
                  <p className="eulen-cards-muted">{cardStatusWords(t, intl, card, clock)}</p>
                </div>
                <CardMenu setId={setId} card={card} n={index + 1} only={cards.data.length === 1} />
              </li>
            );
          })}
        </ol>
      )}
      {/* A quiz's questions are made with their choices: the student writes flashcards (F12). */}
      {set.kind === "quiz" || cards.data.length >= MAX_WRITTEN_CARDS ? null : (
        <Button
          ref={add}
          variant="outline"
          leadingIcon={<Plus strokeWidth={2} />}
          onClick={() => setAdding(true)}
        >
          {t("cards.card.add")}
        </Button>
      )}
      {adding ? (
        <CardDialog setId={setId} card={null} onClose={() => setAdding(false)} finalFocus={add} />
      ) : null}
    </div>
  );
}

function HistoryTab({ setId, timeZone }: { setId: string; timeZone: string | undefined }) {
  const t = useT();
  const intl = useIntl();
  const attempts = useAttempts(setId);
  const failure = readFailure(attempts);
  if (failure !== null) {
    return (
      <StateMessage
        tone="failure"
        title={t("cards.history.failed")}
        reference={failure instanceof ApiError ? failure.correlationId : null}
        headingLevel={3}
        action={
          <Button variant="outline" onClick={() => void attempts.refetch()}>
            {t("cards.tryAgain")}
          </Button>
        }
      />
    );
  }
  if (attempts.data === undefined) return <Placeholder variant="lines" count={3} />;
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

function SetPage({ setId }: { setId: string }) {
  const t = useT();
  const intl = useIntl();
  const renderLink = useRouterAnchor();
  const clock = useClock();
  const query = useSet(setId);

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

  const failure = readFailure(query);
  let body;
  if (failure !== null) {
    const missing = failure instanceof ApiError && failure.code === "not_found";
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
        reference={failure instanceof ApiError ? failure.correlationId : null}
        headingLevel={2}
        action={
          <Button variant="outline" onClick={() => void query.refetch()}>
            {t("cards.tryAgain")}
          </Button>
        }
      />
    );
  } else if (query.data === undefined) {
    body = <Placeholder variant="lines" count={4} />;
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
          <SetMenu set={set} />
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
            <TabsTab value="cards">
              {t(set.kind === "terms" ? "cards.set.tabs.terms" : "cards.set.tabs.cards")}
            </TabsTab>
            <TabsTab value="history">{t("cards.set.tabs.history")}</TabsTab>
          </TabsList>
          <TabsPanel value="cards">
            <CardsTab set={set} clock={clock} />
          </TabsPanel>
          <TabsPanel value="history">
            <HistoryTab setId={set.id} timeZone={clock.timeZone} />
          </TabsPanel>
        </Tabs>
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
