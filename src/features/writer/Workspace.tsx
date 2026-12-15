import { useQueryClient } from "@tanstack/react-query";
import { type ComponentType, type ReactNode, useEffect, useMemo, useState } from "react";
import { useIntl } from "react-intl";
import { Banner } from "../../components/banner";
import { Button } from "../../components/button";
import { toast } from "../../components/toast/toast";
import { ApiError, useApiClient } from "../../lib/api";
import { useCapabilities } from "../capabilities";
import { failureToast, inToast } from "../chat/failures";
import { useMe } from "../preferences/usePreferences";
import {
  acceptProposal,
  askForChange,
  discardProposal,
  type EditTarget,
  listRevisions,
  type Proposal,
  revertTo,
  type WriterDocument,
} from "./api";
import { type AskFailure, AskPanel, type AskScope } from "./AskPanel";
import type { Autosave, SaveState } from "./autosave";
import { compareContent } from "./diff";
import { HistoryList, HistoryPreview, useHistory } from "./HistoryPanel";
import type { HistoryEntry } from "./history";
import type { Kind } from "./kinds";
import { proposalsKey, refreshLists } from "./queries";
import { type Decision, outcome, ReviewView } from "./Review";
import type { KindViews } from "./views";
import { type T, useT } from "./words";

/**
 * What the three kinds' editing areas share (31-writer-architecture.md §8, §9, §17): asking Eulen,
 * reviewing a suggestion, the history and restoring a version, each with its Undo. A kind's area
 * (`DocEditor.tsx`, `SheetEditor.tsx`, `SlidesEditor.tsx`) brings its editing surface and the part an
 * ask may be about; everything else is here, the same for every kind.
 */

export type Mode = "edit" | "history";

/** What became of a suggestion: made (to review), decided (applied or discarded), or found stale. */
export type ProposalEvent = { kind: "made" | "done" | "stale"; proposal: Proposal };

/** A kind's contract, its views and its editing area, as the document screen uses them. */
export interface KindEditor<C, U> {
  kind: Kind<C, U>;
  views: KindViews<U>;
  Area: ComponentType<AreaProps<C>>;
}

/** What the document screen gives a kind's editing area, for one generation of its content. */
export interface AreaProps<C> {
  document: WriterDocument;
  content: C;
  autosave: Autosave<C>;
  state: SaveState;
  mode: Mode;
  setMode: (mode: Mode) => void;
  panel: "ask" | null;
  setPanel: (panel: "ask" | null) => void;
  onReset: (document: WriterDocument, content: C) => void;
  /** The suggestion under review, if any. */
  proposal: Proposal | null;
  /** A suggestion written for a version the document has moved past, if any. */
  stale: Proposal | null;
  /** Why it cannot be reviewed: written for an earlier version, not readable here, or the plan's. */
  staleReason: "version" | "unreadable" | "locked";
  onProposal: (event: ProposalEvent) => void;
  /** A conflict is being settled: the content is not edited meanwhile, as `reset` would drop it. */
  settling: boolean;
  /** Asking Eulen started or ended. */
  onAsking: (asking: boolean) => void;
  /** The plan cannot edit this kind (A §17.1): it is shown, never edited. */
  locked: boolean;
}

/** The refusals of an ask that are about the plan or the usage window, with the backend's own words. */
const LIMIT_CODES = new Set([
  "not_entitled",
  "window_exhausted",
  "cost_ceiling_reached",
  "exceeds_window",
  "free_allowance_exhausted",
  "rate_limited",
  "too_many_actions",
]);

function askFailureOf(error: unknown, t: T): AskFailure {
  if (error instanceof ApiError) {
    if (error.code !== null && LIMIT_CODES.has(error.code)) {
      return {
        kind: "limit",
        message: error.serverMessage ?? t("writer.ask.failed"),
        language: error.serverMessageLanguage,
      };
    }
    if (error.status === 422 || error.status === 413) {
      return {
        kind: "refused",
        message: error.serverMessage,
        language: error.serverMessageLanguage,
      };
    }
    return { kind: "failed", reference: error.correlationId };
  }
  return { kind: "failed", reference: null };
}

/** The editing area's shared work: its state, and the actions the area's controls call. */
export function useEditingWork<C, U>(props: AreaProps<C>, editor: KindEditor<C, U>) {
  const {
    document,
    autosave,
    state,
    mode,
    setMode,
    setPanel,
    onReset,
    proposal,
    stale,
    onProposal,
    settling,
    onAsking,
    locked,
  } = props;
  const { kind } = editor;
  const t = useT();
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const capabilities = useCapabilities().data;
  const [askBusy, setAskBusy] = useState(false);
  const [askFailure, setAskFailure] = useState<AskFailure | null>(null);
  const [reviewBusy, setReviewBusy] = useState(false);
  // The chosen entry, by its latest revision: entries are rebuilt as pages load, so an object would go stale.
  const [selected, setSelected] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);
  // An Undo is going back to an earlier revision: the content waits for it, as `reset` would drop edits.
  const [undoing, setUndoing] = useState(false);
  const history = useHistory(document.id, mode === "history");
  const entitled = capabilities?.capabilities.writer_drafting ?? null;

  const readOnly =
    locked ||
    askBusy ||
    undoing ||
    settling ||
    restoring ||
    mode !== "edit" ||
    proposal !== null ||
    state.kind === "conflict";

  const ask = async (instruction: string, target: EditTarget) => {
    setAskBusy(true);
    onAsking(true);
    setAskFailure(null);
    try {
      if (!(await autosave.flush())) {
        setAskFailure({ kind: "unsaved" });
        return;
      }
      const made = await askForChange(
        client,
        document.id,
        { instruction, target },
        crypto.randomUUID(),
      );
      if (kind.parse(made.content) === null) {
        setAskFailure({ kind: "failed", reference: null });
        return;
      }
      onProposal({ kind: "made", proposal: made });
      setPanel(null);
    } catch (error) {
      setAskFailure(askFailureOf(error, t));
    } finally {
      setAskBusy(false);
      onAsking(false);
    }
  };

  /**
   * The revision the document stands at now: read just before a suggestion is applied or a version
   * restored, so that change's Undo brings back exactly this one.
   */
  const currentRevision = async (): Promise<string | null> => {
    const page = await listRevisions(client, document.id, null);
    return page.body[0]?.id ?? null;
  };

  const restart = (next: WriterDocument) => {
    const nextContent = kind.parse(next.content);
    if (nextContent !== null) onReset(next, nextContent);
  };

  const undoTo = (toastId: string, target: string | null) => {
    setUndoing(true);
    inToast(
      toastId,
      (async () => {
        try {
          if (target === null) throw new Error("no revision to go back to");
          if (!(await autosave.flush())) throw new Error("unsaved");
          restart(await revertTo(client, document.id, target));
          void refreshLists(queryClient, document.id);
        } finally {
          setUndoing(false);
        }
      })(),
      {
        pending: t("writer.history.restoring"),
        success: t("writer.history.restored"),
        failure: (error) =>
          failureToast(error, intl, t("writer.review.undo.failed"), null, toastId),
      },
    );
  };

  const proposed = useMemo(
    () => (proposal === null ? null : kind.parse(proposal.content)),
    [kind, proposal],
  );
  // Compared with the content as the backend stores it, exactly: what the student rejects is kept as
  // stored, so the backend finds every kept unit in the document (A §8.3).
  const stored = proposal === null ? null : autosave.storedContent();
  const stretches = useMemo(
    () => (stored === null || proposed === null ? null : compareContent(kind, stored, proposed)),
    [kind, stored, proposed],
  );

  const finishReview = async (decisions: ReadonlyMap<number, Decision>) => {
    if (proposal === null || stretches === null) return;
    const result = outcome(stretches, decisions);
    setReviewBusy(true);
    try {
      if (result.kind === "none") {
        await discardProposal(client, document.id, proposal.id);
        toast({
          status: "success",
          title: t("writer.review.discarded"),
          id: `writer-review-${proposal.id}`,
        });
        onProposal({ kind: "done", proposal });
      } else {
        const before = await currentRevision();
        const applied = await acceptProposal(
          client,
          document.id,
          proposal,
          result.kind === "all" ? null : kind.fromUnits(result.units),
        );
        onProposal({ kind: "done", proposal });
        restart(applied);
        const toastId = `writer-review-${proposal.id}`;
        toast({
          status: "success",
          id: toastId,
          title: t("writer.review.applied"),
          action: { label: t("writer.undo"), onAction: () => undoTo(toastId, before) },
        });
      }
      void queryClient.invalidateQueries({ queryKey: proposalsKey(document.id) });
      void refreshLists(queryClient, document.id);
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        onProposal({ kind: "stale", proposal });
      } else {
        toast(
          failureToast(
            error,
            intl,
            t("writer.review.failed"),
            null,
            `writer-review-${proposal.id}`,
          ),
        );
      }
    } finally {
      setReviewBusy(false);
    }
  };

  const discardStale = async () => {
    if (stale === null) return;
    try {
      await discardProposal(client, document.id, stale.id);
      onProposal({ kind: "done", proposal: stale });
      void queryClient.invalidateQueries({ queryKey: proposalsKey(document.id) });
    } catch (error) {
      toast(
        failureToast(
          error,
          intl,
          t("writer.review.failed"),
          () => void discardStale(),
          `writer-stale-${stale.id}`,
        ),
      );
    }
  };

  const restore = async (entry: HistoryEntry) => {
    setRestoring(true);
    try {
      if (!(await autosave.flush())) {
        toast({ status: "failure", title: t("writer.history.unsaved"), id: "writer-restore" });
        return;
      }
      const before = await currentRevision();
      const restored = await revertTo(client, document.id, entry.latest.id);
      setMode("edit");
      setSelected(null);
      restart(restored);
      void refreshLists(queryClient, document.id);
      const toastId = `writer-restore-${entry.latest.id}`;
      toast({
        status: "success",
        id: toastId,
        title: t("writer.history.restored"),
        action: { label: t("writer.undo"), onAction: () => undoTo(toastId, before) },
      });
    } catch (error) {
      toast(
        failureToast(
          error,
          intl,
          t("writer.history.restore.failed"),
          () => void restore(entry),
          "writer-restore",
        ),
      );
    } finally {
      setRestoring(false);
    }
  };

  const shownEntry =
    history.entries.find((entry) => entry.latest.id === selected) ?? history.entries[0] ?? null;
  const needsEarlier =
    shownEntry !== null && shownEntry.before === null && history.query.hasNextPage;
  useEffect(() => {
    if (needsEarlier && !history.query.isFetchingNextPage) void history.query.fetchNextPage();
  }, [needsEarlier, history.query]);

  return {
    readOnly,
    entitled,
    ask,
    askBusy,
    askFailure,
    stretches,
    finishReview,
    reviewBusy,
    discardStale,
    restore,
    restoring,
    history,
    shownEntry,
    setSelected,
    needsEarlier,
  };
}

/**
 * The editing area's layout, the same for every kind: a stale suggestion's banner; the main column
 * (the kind's toolbar and surface while editing, the review while a suggestion waits, a version's
 * changes in the history); and the panel beside it (the history's entries, or Ask Eulen).
 */
export function Workspace<C, U>({
  area,
  editor,
  work,
  toolbar,
  surface,
  scope,
  onAskClosed,
}: {
  area: AreaProps<C>;
  editor: KindEditor<C, U>;
  work: ReturnType<typeof useEditingWork<C, U>>;
  /** Above the surface while editing (the formatting toolbar, the formula bar). */
  toolbar?: ReactNode;
  /** The kind's editing surface, kept mounted while a review or the history is shown. */
  surface: ReactNode;
  /** What an ask may be about, in this kind's words. */
  scope: AskScope;
  /** The Ask panel closed: focus returns to the content. */
  onAskClosed: () => void;
}) {
  const t = useT();
  const timeZone = useMe().data?.timezone ?? undefined;
  const { document, mode, setMode, panel, setPanel, proposal, stale, staleReason } = area;
  const editing = mode === "edit" && proposal === null;
  const staleWords =
    staleReason === "unreadable"
      ? { title: t("writer.review.unreadable.title"), body: t("writer.review.unreadable.body") }
      : staleReason === "locked"
        ? { title: t("writer.review.locked.title"), body: t("writer.review.locked.body") }
        : { title: t("writer.review.stale.title"), body: t("writer.review.stale.body") };
  const { history, shownEntry } = work;

  return (
    <>
      {stale === null ? null : (
        <Banner
          tone="info"
          action={
            <Button variant="outline" size="sm" onClick={() => void work.discardStale()}>
              {t("writer.review.stale.discard")}
            </Button>
          }
        >
          <strong>{staleWords.title}</strong> {staleWords.body}
        </Banner>
      )}
      <div
        className="eulen-writer-layout"
        data-panel={panel !== null || mode === "history" ? "" : undefined}
      >
        <div className="eulen-writer-main">
          {editing ? toolbar : null}
          <div hidden={!editing} className="eulen-writer-surface-slot">
            {surface}
          </div>
          {proposal !== null && work.stretches !== null ? (
            <ReviewView
              stretches={work.stretches}
              views={editor.views}
              proposal={proposal}
              busy={work.reviewBusy}
              onFinish={(decisions) => void work.finishReview(decisions)}
              onDismiss={() => void work.finishReview(new Map())}
            />
          ) : null}
          {mode === "history" && shownEntry !== null ? (
            <HistoryPreview
              key={shownEntry.latest.id}
              kind={editor.kind}
              views={editor.views}
              documentId={document.id}
              entry={shownEntry}
              isCurrent={shownEntry === history.entries[0]}
              needsEarlier={work.needsEarlier}
              restoring={work.restoring}
              locked={area.locked}
              onRestore={() => void work.restore(shownEntry)}
            />
          ) : null}
        </div>
        {mode === "history" ? (
          <aside className="eulen-writer-aside" aria-labelledby="eulen-writer-history-title">
            <div className="eulen-writer-aside-head">
              <h2 id="eulen-writer-history-title" className="eulen-writer-panel-title">
                {t("writer.history.title")}
              </h2>
              <Button variant="ghost" size="sm" onClick={() => setMode("edit")}>
                {t("writer.history.close")}
              </Button>
            </div>
            <HistoryList
              history={history}
              selected={shownEntry?.latest.id ?? null}
              onSelect={(entry) => work.setSelected(entry.latest.id)}
              timeZone={timeZone}
            />
          </aside>
        ) : panel === "ask" && editing ? (
          <aside className="eulen-writer-aside">
            <AskPanel
              entitled={work.entitled}
              scope={scope}
              busy={work.askBusy}
              failure={work.askFailure}
              onAsk={(instruction, target) => void work.ask(instruction, target)}
              onClose={() => {
                setPanel(null);
                onAskClosed();
              }}
            />
          </aside>
        ) : null}
      </div>
    </>
  );
}
