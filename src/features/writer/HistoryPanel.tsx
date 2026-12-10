import { History as HistoryIcon, MessageSquareText, Undo2, UserPen } from "lucide-react";
import { useMemo } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import { Placeholder } from "../../components/placeholder";
import { StateMessage } from "../../components/state-message";
import { ApiError } from "../../lib/api";
import { compareUnits, hunks } from "./diff";
import { entriesOf, type EntryKind, type HistoryEntry } from "./history";
import type { Kind } from "./kinds";
import { flatten, useRevision, useRevisions } from "./queries";
import { ComparisonView, type KindViews } from "./views";
import { isolate, useT } from "./words";

const ICONS: Record<EntryKind, typeof UserPen> = {
  mine: UserPen,
  eulen: MessageSquareText,
  restore: Undo2,
  created: HistoryIcon,
};

/** The document's history (32-writer.md §4.5): its entries, and the one chosen. */
export function useHistory(documentId: string, open: boolean) {
  const query = useRevisions(documentId, open);
  const entries = useMemo(
    () => entriesOf(flatten(query.data), query.data !== undefined && !query.hasNextPage),
    [query.data, query.hasNextPage],
  );
  return { query, entries };
}

export function HistoryList({
  history,
  selected,
  onSelect,
  timeZone,
}: {
  history: ReturnType<typeof useHistory>;
  selected: string | null;
  onSelect: (entry: HistoryEntry) => void;
  timeZone: string | undefined;
}) {
  const t = useT();
  const intl = useIntl();
  const { query, entries } = history;
  if (query.isPending) return <Placeholder variant="rows" count={5} />;
  if (query.isError && query.data === undefined) {
    return (
      <StateMessage
        tone="failure"
        title={t("writer.history.failed")}
        reference={query.error instanceof ApiError ? query.error.correlationId : null}
        headingLevel={3}
        action={
          <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
            {t("writer.tryAgain")}
          </Button>
        }
      />
    );
  }
  const name = (entry: HistoryEntry) =>
    t(
      entry.kind === "mine"
        ? "writer.history.mine"
        : entry.kind === "eulen"
          ? "writer.history.eulen"
          : entry.kind === "restore"
            ? "writer.history.restore.entry"
            : "writer.history.created",
    );
  const moment = (iso: string) =>
    intl.formatDate(Date.parse(iso), {
      dateStyle: "medium",
      timeStyle: "short",
      ...(timeZone === undefined ? {} : { timeZone }),
    });
  return (
    <>
      <ul className="eulen-writer-history" aria-label={t("writer.history.list")}>
        {entries.map((entry, index) => {
          const Icon = ICONS[entry.kind];
          const current = selected === entry.latest.id;
          return (
            <li key={entry.latest.id}>
              <button
                type="button"
                className="eulen-writer-history-entry"
                aria-current={current ? "true" : undefined}
                onClick={() => onSelect(entry)}
              >
                <Icon strokeWidth={2} aria-hidden="true" className="eulen-writer-history-icon" />
                <span className="eulen-writer-history-text">
                  <span className="eulen-writer-history-name">{name(entry)}</span>
                  <span className="eulen-writer-history-when">
                    {moment(entry.latest.created_at)}
                  </span>
                  {entry.kind === "eulen" && entry.latest.instruction !== null ? (
                    <span className="eulen-writer-history-asked" dir="auto">
                      {t("writer.history.asked", {
                        instruction: isolate(entry.latest.instruction),
                      })}
                    </span>
                  ) : null}
                  {index === 0 ? (
                    <span className="eulen-writer-history-current">
                      {t("writer.history.current")}
                    </span>
                  ) : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {query.isFetchNextPageError ? (
        <div className="eulen-writer-more" role="alert">
          <span>{t("writer.moreFailed")}</span>
          <Button variant="outline" size="sm" onClick={() => void query.fetchNextPage()}>
            {t("writer.tryAgain")}
          </Button>
        </div>
      ) : query.hasNextPage ? (
        <Button
          variant="outline"
          size="sm"
          className="eulen-writer-more-button"
          loading={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          {t("writer.more")}
        </Button>
      ) : null}
    </>
  );
}

/**
 * One entry, shown as what changed in it: its last revision compared with the revision before it, in
 * tracked changes; the first version, whole. Restoring it is offered on any but the current one.
 */
export function HistoryPreview<C, U>({
  kind,
  views,
  documentId,
  entry,
  isCurrent,
  needsEarlier,
  restoring,
  locked,
  onRestore,
}: {
  kind: Kind<C, U>;
  views: KindViews<U>;
  documentId: string;
  entry: HistoryEntry;
  isCurrent: boolean;
  /** The revision before this entry is on a page not loaded yet. */
  needsEarlier: boolean;
  restoring: boolean;
  /** The plan cannot edit this kind: a version is shown, not restored (A §17.1). */
  locked: boolean;
  onRestore: () => void;
}) {
  const t = useT();
  const after = useRevision(documentId, entry.latest.id);
  const before = useRevision(documentId, entry.before?.id ?? null);
  const afterContent = useMemo(
    () => (after.data === undefined ? null : kind.parse(after.data.content)),
    [kind, after.data],
  );
  const beforeContent = useMemo(
    () => (before.data === undefined ? null : kind.parse(before.data.content)),
    [kind, before.data],
  );
  const stretches = useMemo(
    () =>
      afterContent !== null && beforeContent !== null
        ? compareUnits(kind.units(beforeContent), kind.units(afterContent), kind.key)
        : null,
    [kind, afterContent, beforeContent],
  );
  const { Units } = views;

  let body;
  if (after.isError || before.isError) {
    const error = after.error ?? before.error;
    body = (
      <StateMessage
        tone="failure"
        title={t("writer.history.versionFailed")}
        reference={error instanceof ApiError ? error.correlationId : null}
        headingLevel={3}
        action={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void after.refetch();
              if (entry.before !== null) void before.refetch();
            }}
          >
            {t("writer.tryAgain")}
          </Button>
        }
      />
    );
  } else if (after.isPending || (entry.before !== null && before.isPending) || needsEarlier) {
    body = <Placeholder variant="lines" count={8} />;
  } else if (afterContent === null) {
    body = <p className="eulen-writer-muted">{t("writer.doc.unreadable.body")}</p>;
  } else if (entry.before === null || beforeContent === null || stretches === null) {
    body = (
      <>
        <p className="eulen-writer-muted">{t("writer.history.first")}</p>
        <div
          className="eulen-writer-surface eulen-writer-readonly"
          data-reading-text={views.reading ? "" : undefined}
        >
          <Units units={kind.units(afterContent)} />
        </div>
      </>
    );
  } else if (hunks(stretches).length === 0) {
    body = <p className="eulen-writer-muted">{t("writer.history.noChanges")}</p>;
  } else {
    body = <ComparisonView stretches={stretches} views={views} />;
  }

  return (
    <section
      className="eulen-writer-history-preview"
      aria-labelledby="eulen-writer-history-preview"
    >
      <div className="eulen-writer-history-preview-bar">
        <h2 id="eulen-writer-history-preview" className="eulen-writer-panel-title">
          {t("writer.history.changes")}
        </h2>
        {isCurrent || locked ? null : (
          <Button
            variant="outline"
            size="sm"
            loading={restoring}
            loadingLabel={t("writer.history.restoring")}
            disabled={afterContent === null}
            onClick={onRestore}
          >
            {t("writer.history.restore")}
          </Button>
        )}
      </div>
      {body}
    </section>
  );
}
