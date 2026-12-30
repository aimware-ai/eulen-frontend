import { useQueryClient } from "@tanstack/react-query";
import {
  type ComponentType,
  createContext,
  type ReactNode,
  use,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useIntl } from "react-intl";
import { Banner } from "../../components/banner";
import { X } from "lucide-react";
import { Button, IconButton } from "../../components/button";
import { Sheet } from "../../components/sheet";
import { toast } from "../../components/toast/toast";
import { Tooltip } from "../../components/tooltip";
import { ApiError, useApiClient } from "../../lib/api";
import { useInlineSizeRem } from "../../lib/layout/media";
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
import { useAsking } from "./asking";
import { AskPanel, type AskScope } from "./AskPanel";
import type { Autosave, SaveState } from "./autosave";
import { compareContent } from "./diff";
import { FeedbackPanel, useAskingFeedback } from "./FeedbackPanel";
import { HistoryList, HistoryPreview, useHistory } from "./HistoryPanel";
import type { HistoryEntry } from "./history";
import type { Kind } from "./kinds";
import { proposalsKey, refreshLists } from "./queries";
import { type Decision, outcome, ReviewView } from "./Review";
import type { KindViews } from "./views";
import { NO_START_KEY, OUTLINE_CHOICES, type PageWidth, useDeviceChoice } from "./studio/device";
import { useT } from "./words";
import "./studio/studio.css";

/**
 * What the three kinds' editing areas share (31-writer-architecture.md §8, §9, §17): asking Eulen,
 * reviewing a suggestion, the history and restoring a version, each with its Undo. A kind's area
 * (`DocEditor.tsx`, `SheetEditor.tsx`, `SlidesEditor.tsx`) brings its editing surface and the part an
 * ask may be about; everything else is here, the same for every kind.
 */

export type Mode = "edit" | "history";

/** What is open at the page's end while it is edited. */
export type Panel = "ask" | "feedback" | null;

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
  panel: Panel;
  setPanel: (panel: Panel) => void;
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
  /** The plan cannot edit this kind (A §17.1): it is shown, never edited. */
  locked: boolean;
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
    locked,
  } = props;
  const { kind } = editor;
  const t = useT();
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const capabilities = useCapabilities().data;
  const asking = useAsking("suggestion", document.id);
  const { stop: stopAsking, clear: forgetFailure } = asking;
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
    asking.busy ||
    undoing ||
    settling ||
    restoring ||
    mode !== "edit" ||
    proposal !== null ||
    state.kind === "conflict";

  const feedback = useAskingFeedback(document.id, () =>
    autosave.flush().then((ok) => ok || autosave.isClean()),
  );

  const ask = async (instruction: string, target: EditTarget, sources: readonly string[]) => {
    const made = await asking.run({
      flush: () => autosave.flush(),
      asked: () => JSON.stringify([autosave.currentVersion(), instruction, target, sources]),
      send: (key, signal) =>
        askForChange(client, document.id, { instruction, target, sources }, key, signal),
      // Applied or discarded already, found among those still waiting for a decision.
      spent: (suggestion) => suggestion.status !== "proposed",
    });
    if (made === null) return;
    if (kind.parse(made.content) === null) {
      asking.fail({ kind: "failed", reference: null });
      return;
    }
    onProposal({ kind: "made", proposal: made });
    setPanel(null);
  };

  // A suggestion is for the text it was asked about, on this screen: once that is gone nothing waits
  // for it. Finished, it is found among those waiting for a decision when the document is next opened.
  useEffect(
    () => () => {
      stopAsking();
      forgetFailure();
    },
    [stopAsking, forgetFailure],
  );
  // Found there first, it is under review already.
  const reviewing = proposal !== null;
  useEffect(() => {
    if (reviewing) stopAsking();
  }, [reviewing, stopAsking]);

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
          result.kind === "all" ? null : kind.fromUnits(result.units, proposed ?? undefined),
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
    asking,
    feedback,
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
 * What the document screen says into the workspace it does not draw itself (`DocumentScreen.tsx`): the
 * banner for what needs the student about saving or the plan, and the save status where the bar has no
 * room for it.
 */
export interface WorkspaceShell {
  banner: ReactNode;
  status: ReactNode;
}

export const WorkspaceShellContext = createContext<WorkspaceShell>({ banner: null, status: null });

/** How the workspace is laid out now, for a kind's toolbar and strip. */
export interface WorkspaceLayout {
  /** The editing surface stands on a desk: there is room around it. False on a narrow screen. */
  desk: boolean;
  /** The surface is being edited: no suggestion is under review and the history is closed. */
  editing: boolean;
  /** Whether the panel at the inline start (the outline, the slides) is shown. */
  startOpen: boolean;
  toggleStart: () => void;
}

const WorkspaceLayoutContext = createContext<WorkspaceLayout>({
  desk: true,
  editing: true,
  startOpen: false,
  toggleStart: () => undefined,
});

/** The workspace's layout, for a control in a kind's toolbar or strip (the outline's button, the page's width). */
export function useWorkspaceLayout(): WorkspaceLayout {
  return use(WorkspaceLayoutContext);
}

/** The panel at the inline start: the document's outline, a deck's slides. */
export interface WorkspaceStart {
  title: string;
  closeLabel: string;
  /** Where this device keeps whether it is open beside the page. */
  storageKey: string;
  /**
   * Where it comes in the keyboard's order: `before` the surface (a deck's slides, chosen first), or
   * `after` it (a document's outline: the text is one Tab from its toolbar, 32-writer.md §13). It is
   * drawn at the inline start either way.
   */
  order: "before" | "after";
  /**
   * Its content. A control in it that chooses a place (a heading, a slide) carries `data-start-go`:
   * where the panel is a sheet, choosing one closes it.
   */
  content: ReactNode;
}

/** The panel sits beside the surface from this width of the workspace, in rem; above it below. */
const PANEL_BESIDE_REM = 56;
/** The start panel sits beside the surface from this width; below, it is a sheet from the inline start. */
const START_BESIDE_REM = 64;
/** Below this width the surface fills the workspace edge to edge, with no desk. */
const DESK_FROM_REM = 40;

/**
 * The editing area's layout, the same for every kind (37-writer-document-workspace.md §4): one toolbar
 * row that stays put; under it the kind's surface, which scrolls alone, with a panel at the inline
 * start (the outline, the slides) and one at the inline end (Ask Eulen, the history), each behind a
 * hairline; and a quiet strip at the foot. A suggestion's review and a version's changes are read as a
 * page on the desk, in every kind. What needs the student is said between the toolbar and the surface.
 */
export function Workspace<C, U>({
  area,
  editor,
  work,
  toolbar,
  surface,
  place,
  pageWidth = "fit",
  start,
  strip,
  scope,
  onShowQuote,
  onPanelClosed,
}: {
  area: AreaProps<C>;
  editor: KindEditor<C, U>;
  work: ReturnType<typeof useEditingWork<C, U>>;
  /** The toolbar's row while editing (the formatting toolbar, the formula bar, the deck's controls). */
  toolbar: ReactNode;
  /** The kind's editing surface, kept mounted while a review or the history is shown. */
  surface: ReactNode;
  /**
   * Where the surface stands: `page`, as paper on the desk (a document's text); `desk`, on the desk with
   * its own paper (a deck's slide); `edge`, filling the workspace and scrolling itself (a grid).
   */
  place: "page" | "desk" | "edge";
  /** The page's width, where the surface is a page. A review and a version fit the window. */
  pageWidth?: PageWidth;
  start?: WorkspaceStart;
  /** The strip under the surface, in this kind's words (the word count, the sheets, the slide's place). */
  strip: ReactNode;
  /** What an ask may be about, in this kind's words. */
  scope: AskScope;
  /** Shows words feedback quotes where they stand in the content; false where they no longer do. */
  onShowQuote: (quote: string) => boolean;
  /** Ask or Feedback closed: focus returns to the content. */
  onPanelClosed: () => void;
}) {
  const t = useT();
  const shell = use(WorkspaceShellContext);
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

  const root = useRef<HTMLDivElement>(null);
  // Until the workspace is measured, the window's width stands in, so a phone's first frame is already
  // the narrow layout (where nothing can be measured, there is room for everything).
  const [windowRem] = useState(() =>
    typeof window === "undefined" || typeof ResizeObserver === "undefined"
      ? Number.POSITIVE_INFINITY
      : window.innerWidth /
        (Number.parseFloat(getComputedStyle(window.document.documentElement).fontSize) || 16),
  );
  const width = useInlineSizeRem(root) ?? windowRem;
  const panelBeside = width >= PANEL_BESIDE_REM;
  const startBeside = width >= START_BESIDE_REM;
  const desk = width >= DESK_FROM_REM;
  // Beside the surface, the start panel is as the student left it on this device; as a sheet, it is
  // opened when wanted and closes once a place is chosen.
  const [startKept, setStartKept] = useDeviceChoice(
    start?.storageKey ?? NO_START_KEY,
    OUTLINE_CHOICES,
    "open",
  );
  const [startSheet, setStartSheet] = useState(false);
  // A sheet hidden by the layout or by a review is closed, not waiting to come back on its own.
  if (startSheet && (startBeside || !editing)) setStartSheet(false);
  const layout: WorkspaceLayout = {
    desk,
    editing,
    startOpen: start !== undefined && (startBeside ? startKept === "open" : startSheet),
    toggleStart: () => {
      if (startBeside) setStartKept(startKept === "open" ? "closed" : "open");
      else setStartSheet(!startSheet);
    },
  };

  const side: ReactNode =
    mode === "history" ? (
      <aside
        className="eulen-studio-panel"
        aria-labelledby="eulen-writer-history-title"
        tabIndex={-1}
      >
        <div className="eulen-studio-panel-head">
          <h2 id="eulen-writer-history-title" className="eulen-writer-panel-title">
            {t("writer.history.title")}
          </h2>
          <Tooltip label={t("writer.history.close")} side="bottom">
            <IconButton
              label={t("writer.history.close")}
              variant="ghost"
              size="sm"
              onClick={() => setMode("edit")}
            >
              <X strokeWidth={2} />
            </IconButton>
          </Tooltip>
        </div>
        <HistoryList
          history={history}
          selected={shownEntry?.latest.id ?? null}
          onSelect={(entry) => work.setSelected(entry.latest.id)}
          timeZone={timeZone}
        />
      </aside>
    ) : panel === "ask" && editing ? (
      <aside className="eulen-studio-panel" tabIndex={-1}>
        <AskPanel
          entitled={work.entitled}
          scope={scope}
          asking={work.asking}
          onAsk={(instruction, target, sources) => void work.ask(instruction, target, sources)}
          onClose={() => {
            setPanel(null);
            onPanelClosed();
          }}
        />
      </aside>
    ) : panel === "feedback" && editing ? (
      <aside className="eulen-studio-panel" tabIndex={-1}>
        <FeedbackPanel
          document={document}
          asking={work.feedback}
          onShowQuote={onShowQuote}
          onClose={() => {
            setPanel(null);
            onPanelClosed();
          }}
        />
      </aside>
    ) : null;

  const reading =
    proposal !== null && work.stretches !== null ? (
      <ReviewView
        stretches={work.stretches}
        views={editor.views}
        proposal={proposal}
        busy={work.reviewBusy}
        onFinish={(decisions) => void work.finishReview(decisions)}
        onDismiss={() => void work.finishReview(new Map())}
      />
    ) : mode === "history" && shownEntry !== null ? (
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
    ) : null;

  const startPanel =
    editing && start !== undefined && startBeside && layout.startOpen ? (
      <nav
        className="eulen-studio-outline"
        data-order={start.order}
        // Its entries are the keyboard's stops; the scrolling box itself is not one.
        tabIndex={-1}
        aria-labelledby="eulen-studio-start-title"
      >
        <h2 id="eulen-studio-start-title" className="eulen-studio-outline-title">
          {start.title}
        </h2>
        {start.content}
      </nav>
    ) : null;

  const notices = shell.banner !== null || stale !== null;
  return (
    <WorkspaceLayoutContext value={layout}>
      <div
        className="eulen-studio"
        ref={root}
        data-panel={side === null ? undefined : panelBeside ? "beside" : "above"}
        data-desk={desk ? "" : undefined}
        data-place={editing ? place : "page"}
      >
        {editing ? toolbar : null}
        {notices ? (
          <div className="eulen-studio-notices">
            {shell.banner}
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
          </div>
        ) : null}
        <div className="eulen-studio-body">
          {start?.order === "before" ? startPanel : null}
          {panelBeside ? null : side}
          <div
            className="eulen-studio-canvas"
            // While a suggestion or a version is read, nothing in the page need take focus: the page's
            // own scrolling is then reachable from the keyboard (WCAG 2.1.1).
            // While editing, the surface's own fields are the keyboard's way in, so the scroller is no
            // stop of its own (Firefox would make any scrolling box one).
            {...(editing
              ? { tabIndex: -1 }
              : { tabIndex: 0, role: "region", "aria-label": t("writer.reading.label") })}
          >
            {place === "page" ? (
              <div className="eulen-studio-page" data-width={pageWidth} hidden={!editing}>
                {surface}
              </div>
            ) : (
              <div className="eulen-studio-surface" hidden={!editing}>
                {surface}
              </div>
            )}
            {reading === null ? null : (
              <div className="eulen-studio-page" data-width="fit">
                {reading}
              </div>
            )}
          </div>
          {start?.order === "after" ? startPanel : null}
          {panelBeside ? side : null}
        </div>
        <section className="eulen-studio-status" aria-label={t("writer.strip.label")}>
          {shell.status}
          {strip}
        </section>
      </div>
      {start === undefined || startBeside ? null : (
        <Sheet
          open={startSheet}
          onOpenChange={setStartSheet}
          side="start"
          title={start.title}
          closeLabel={start.closeLabel}
          width="20rem"
        >
          {/* The sheet is named for the panel; a choice made in it arrives as its button's click. */}
          {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- the buttons inside are the keyboard's path. */}
          <div
            className="eulen-studio-outline-sheet"
            onClick={(event) => {
              if (event.target instanceof Element && event.target.closest("[data-start-go]")) {
                setStartSheet(false);
              }
            }}
          >
            {start.content}
          </div>
        </Sheet>
      )}
    </WorkspaceLayoutContext>
  );
}
