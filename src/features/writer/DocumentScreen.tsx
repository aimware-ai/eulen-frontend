import { useQueryClient } from "@tanstack/react-query";
import { Ellipsis, FileDown, History as HistoryIcon, PenLine, Trash2 } from "lucide-react";
import type { TRange } from "platejs";
import { Plate, PlateContent, usePlateEditor, useEditorSelector } from "platejs/react";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useIntl } from "react-intl";
import { Banner } from "../../components/banner";
import { Button, ButtonLink, IconButton } from "../../components/button";
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownTrigger,
} from "../../components/dropdown";
import { InlineRename } from "../../components/inline-rename";
import { Placeholder } from "../../components/placeholder";
import { StateMessage } from "../../components/state-message";
import { toast } from "../../components/toast/toast";
import { Tooltip } from "../../components/tooltip";
import { ApiError, useApiClient } from "../../lib/api";
import { useSession } from "../../lib/auth";
import { useCapabilities } from "../capabilities";
import { useRouterAnchor } from "../chat/anchor";
import { failureToast, inToast } from "../chat/failures";
import { useMe } from "../preferences/usePreferences";
import {
  acceptProposal,
  askForChange,
  discardProposal,
  docContentOf,
  type EditTarget,
  fetchDocument,
  listRevisions,
  type Proposal,
  renameDocument,
  revertTo,
  saveContent,
  type WriterDocument,
} from "./api";
import { EXPORT_FORMATS, useDeleteDocument, useDocumentExport } from "./actions";
import { type AskFailure, AskPanel } from "./AskPanel";
import { Autosave, readKept, type SaveState } from "./autosave";
import { caretBlock, currentLink } from "./commands";
import { citationSchema, type DocContent, fromEditor, LIMITS, toEditor } from "./content";
import { HistoryList, HistoryPreview, useHistory } from "./HistoryPanel";
import type { HistoryEntry } from "./history";
import { documentKey, proposalsKey, refreshLists, useDocument, useOpenProposals } from "./queries";
import { outcome, proposedContent, ReviewView } from "./Review";
import { WRITER_PLUGINS } from "./schema";
import { handleShortcut, LinkDialog, Toolbar } from "./Toolbar";
import { unsavedKey } from "./unsaved";
import { WriterI18n } from "./WriterI18n";
import { isolate, kindWords, type T, useT } from "./words";
import "./writer.css";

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

/** What the status line says for a save state, in words; null where nothing needs saying. */
function statusWords(t: T, state: SaveState): string | null {
  if (state.kind === "saved") return t("writer.status.saved");
  if (state.kind === "pending" || state.kind === "saving") return t("writer.status.saving");
  if (state.kind === "offline") return t("writer.status.offline");
  if (state.kind === "refused") return t("writer.status.refused");
  return null;
}

/** Why a save was refused, in words the student can act on. */
function refusalWords(t: T, state: Extract<SaveState, { kind: "refused" }>): string {
  if (state.problem !== null) {
    if (state.problem.kind === "headingTooLong") {
      return t("writer.refused.headingTooLong", { max: LIMITS.headingText });
    }
    if (state.problem.kind === "paragraphTooComplex")
      return t("writer.refused.paragraphTooComplex");
    return t("writer.refused.tooManyBlocks", { max: LIMITS.blocks });
  }
  const error = state.error;
  if (error?.status === 413) return t("writer.refused.tooLarge");
  if (error?.status === 422) return t("writer.refused.invalid");
  if (error?.status === 404) return t("writer.refused.gone");
  return error?.serverMessage ?? t("writer.refused.generic");
}

type Mode = "edit" | "history";

/** What became of a suggestion: made (to review), decided (applied or discarded), or found stale. */
type ProposalEvent = { kind: "made" | "done" | "stale"; proposal: Proposal };

/** The document's title, renamed in place. */
function Title({ document }: { document: WriterDocument }) {
  const t = useT();
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const [renaming, setRenaming] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const save = (title: string) => {
    setRenaming(false);
    const trimmed = title.trim();
    if (trimmed === "" || trimmed === document.title) return;
    queryClient.setQueryData<WriterDocument>(documentKey(document.id), {
      ...document,
      title: trimmed,
    });
    renameDocument(client, document.id, trimmed).then(
      (renamed) => {
        queryClient.setQueryData<WriterDocument>(documentKey(document.id), (previous) =>
          previous === undefined ? renamed : { ...previous, title: renamed.title },
        );
        void refreshLists(queryClient);
      },
      (error: unknown) => {
        queryClient.setQueryData<WriterDocument>(documentKey(document.id), (previous) =>
          previous === undefined ? previous : { ...previous, title: document.title },
        );
        toast(
          failureToast(
            error,
            intl,
            t("writer.title.failed"),
            () => save(trimmed),
            `writer-rename-${document.id}`,
          ),
        );
      },
    );
  };
  if (renaming) {
    return (
      <InlineRename
        value={document.title}
        label={t("writer.title.label")}
        maxLength={300}
        size="md"
        onSave={(title) => save(title)}
        onCancel={() => {
          setRenaming(false);
          requestAnimationFrame(() => headingRef.current?.focus());
        }}
      />
    );
  }
  return (
    <div className="eulen-writer-title-row">
      <h1 ref={headingRef} tabIndex={-1} className="eulen-writer-title" dir="auto">
        {document.title}
      </h1>
      <Tooltip label={t("writer.title.rename")}>
        <IconButton
          label={t("writer.title.rename")}
          variant="ghost"
          size="sm"
          onClick={() => setRenaming(true)}
        >
          <PenLine strokeWidth={2} />
        </IconButton>
      </Tooltip>
    </div>
  );
}

/** The download menu: the formats a document of this kind is exported in. */
function DownloadMenu({
  document,
  before,
}: {
  document: WriterDocument;
  before: () => Promise<boolean>;
}) {
  const t = useT();
  const exportDocument = useDocumentExport();
  const formats = EXPORT_FORMATS[document.kind] ?? [];
  if (formats.length === 0) return null;
  return (
    <Dropdown>
      <DropdownTrigger variant="outline" size="sm" leadingIcon={<FileDown strokeWidth={2} />}>
        {t("writer.export")}
      </DropdownTrigger>
      <DropdownContent align="end" width="16rem">
        {formats.map((format) => (
          <DropdownItem
            key={format}
            onClick={() => {
              void before().then((saved) => {
                if (saved) exportDocument(document.id, format);
                else
                  toast({
                    status: "failure",
                    title: t("writer.export.unsaved"),
                    id: `writer-export-${document.id}`,
                  });
              });
            }}
          >
            {t(`writer.export.${format}`)}
          </DropdownItem>
        ))}
      </DropdownContent>
    </Dropdown>
  );
}

/** The document's own menu. */
function MoreMenu({ document }: { document: WriterDocument }) {
  const t = useT();
  const intl = useIntl();
  const remove = useDeleteDocument();
  return (
    <Dropdown>
      <Tooltip label={intl.formatMessage({ id: "threadMenu.moreShort" })}>
        <DropdownTrigger
          variant="ghost"
          size="sm"
          iconOnly
          label={t("writer.menu", { title: isolate(document.title) })}
        >
          <Ellipsis strokeWidth={2} />
        </DropdownTrigger>
      </Tooltip>
      <DropdownContent align="end" width="14rem">
        <DropdownItem
          icon={<Trash2 strokeWidth={2} />}
          variant="destructive"
          onClick={() => remove(document.id, document.title, true)}
        >
          {t("writer.delete")}
        </DropdownItem>
      </DropdownContent>
    </Dropdown>
  );
}

/**
 * The status line: what is saved, said where the student looks after typing. It changes every few
 * seconds, so it is not announced; what needs the student (offline, a refusal, a conflict) is, once,
 * by the banner that says it.
 */
function SaveStatus({ state }: { state: SaveState }) {
  const t = useT();
  const words = statusWords(t, state);
  if (words === null) return null;
  return (
    <p className="eulen-writer-status" data-state={state.kind}>
      {words}
    </p>
  );
}

/**
 * The editing area under the header, for one generation of the document's content: a suggestion
 * accepted, a version restored or the other side of a conflict starts a new one with that content.
 */
function EditingArea({
  document,
  content,
  autosave,
  state,
  mode,
  setMode,
  panel,
  setPanel,
  onReset,
  proposal,
  stale,
  staleReason,
  onProposal,
  settling,
  onAsking,
}: {
  document: WriterDocument;
  content: DocContent;
  autosave: Autosave;
  state: SaveState;
  mode: Mode;
  setMode: (mode: Mode) => void;
  panel: "ask" | null;
  setPanel: (panel: "ask" | null) => void;
  onReset: (document: WriterDocument, content: DocContent) => void;
  /** The suggestion under review, if any. */
  proposal: Proposal | null;
  /** A suggestion written for a version the document has moved past, if any. */
  stale: Proposal | null;
  /** Why it cannot be reviewed: written for an earlier version, or not readable here. */
  staleReason: "version" | "unreadable";
  onProposal: (event: ProposalEvent) => void;
  /** A conflict is being settled: the text is not edited meanwhile, as `reset` would drop it. */
  settling: boolean;
  /** Asking Eulen started or ended. */
  onAsking: (asking: boolean) => void;
}) {
  const t = useT();
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const capabilities = useCapabilities().data;
  const timeZone = useMe().data?.timezone ?? undefined;
  const editor = usePlateEditor({ plugins: WRITER_PLUGINS, value: toEditor(content) });
  const [askBusy, setAskBusy] = useState(false);
  const [askFailure, setAskFailure] = useState<AskFailure | null>(null);
  const [reviewBusy, setReviewBusy] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkSelection, setLinkSelection] = useState<TRange | null>(null);
  // The chosen entry, by its latest revision: entries are rebuilt as pages load, so an object would go stale.
  const [selected, setSelected] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);
  // An Undo is going back to an earlier revision: the text waits for it, as `reset` would drop typing.
  const [undoing, setUndoing] = useState(false);
  const history = useHistory(document.id, mode === "history");
  const entitled = capabilities?.capabilities.writer_drafting ?? null;

  const readOnly =
    askBusy ||
    undoing ||
    settling ||
    restoring ||
    mode !== "edit" ||
    proposal !== null ||
    state.kind === "conflict";

  const openLink = useCallback(() => {
    const link = currentLink(editor);
    if (editor.selection === null || (editor.api.isCollapsed() && link === null)) {
      toast({ title: t("writer.link.selectFirst"), id: "writer-link" });
      return;
    }
    setLinkSelection(editor.selection);
    setLinkOpen(true);
  }, [editor, t]);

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
      if (proposedContent(made) === null) {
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

  const undoTo = (toastId: string, target: string | null) => {
    setUndoing(true);
    inToast(
      toastId,
      (async () => {
        try {
          if (target === null) throw new Error("no revision to go back to");
          if (!(await autosave.flush())) throw new Error("unsaved");
          const restored = await revertTo(client, document.id, target);
          const restoredContent = docContentOf(restored);
          if (restoredContent !== null) onReset(restored, restoredContent);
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

  const finishReview = async (
    decisions: Parameters<Parameters<typeof ReviewView>[0]["onFinish"]>[0],
    stretches: Parameters<Parameters<typeof ReviewView>[0]["onFinish"]>[1],
  ) => {
    if (proposal === null) return;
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
          result.kind === "all" ? null : { blocks: result.blocks },
        );
        const appliedContent = docContentOf(applied);
        onProposal({ kind: "done", proposal });
        if (appliedContent !== null) onReset(applied, appliedContent);
        const toastId = `writer-review-${proposal.id}`;
        toast({
          status: "success",
          id: toastId,
          title: t("writer.review.applied"),
          action: {
            label: t("writer.undo"),
            onAction: () => undoTo(toastId, before),
          },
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
      const restoredContent = docContentOf(restored);
      setMode("edit");
      setSelected(null);
      if (restoredContent !== null) onReset(restored, restoredContent);
      void refreshLists(queryClient, document.id);
      const toastId = `writer-restore-${entry.latest.id}`;
      toast({
        status: "success",
        id: toastId,
        title: t("writer.history.restored"),
        action: {
          label: t("writer.undo"),
          onAction: () => undoTo(toastId, before),
        },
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

  const proposed = proposal === null ? null : proposedContent(proposal);
  const staleWords =
    staleReason === "unreadable"
      ? { title: t("writer.review.unreadable.title"), body: t("writer.review.unreadable.body") }
      : { title: t("writer.review.stale.title"), body: t("writer.review.stale.body") };
  const shownEntry =
    history.entries.find((entry) => entry.latest.id === selected) ?? history.entries[0] ?? null;
  const needsEarlier =
    shownEntry !== null && shownEntry.before === null && history.query.hasNextPage;
  useEffect(() => {
    if (needsEarlier && !history.query.isFetchingNextPage) void history.query.fetchNextPage();
  }, [needsEarlier, history.query]);

  return (
    <Plate
      editor={editor}
      readOnly={readOnly}
      onValueChange={({ value }) => autosave.edit(fromEditor(value))}
    >
      {stale === null ? null : (
        <Banner
          tone="info"
          action={
            <Button variant="outline" size="sm" onClick={() => void discardStale()}>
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
          {mode === "edit" && proposal === null ? (
            <>
              <Toolbar disabled={readOnly} onLink={openLink} />
              <CitationNote />
            </>
          ) : null}
          <div
            hidden={mode !== "edit" || proposal !== null}
            className="eulen-writer-surface"
            data-reading-text=""
          >
            <PlateContent
              className="eulen-writer-editor"
              aria-label={t("writer.editor.label")}
              aria-multiline="true"
              spellCheck
              onKeyDown={(event) => {
                handleShortcut(event, editor, {
                  link: openLink,
                  save: () => void autosave.flush(),
                });
              }}
            />
          </div>
          {proposal !== null && proposed !== null ? (
            <ReviewView
              // Compared with the content as the backend stores it, exactly: what the student rejects is
              // kept as stored, so the backend finds every kept block in the document (A §8.3).
              current={autosave.storedContent()}
              proposal={proposal}
              proposed={proposed}
              busy={reviewBusy}
              onFinish={(decisions, stretches) => void finishReview(decisions, stretches)}
              onDismiss={() => void finishReview(new Map(), [])}
            />
          ) : null}
          {mode === "history" && shownEntry !== null ? (
            <HistoryPreview
              key={shownEntry.latest.id}
              documentId={document.id}
              entry={shownEntry}
              isCurrent={shownEntry === history.entries[0]}
              needsEarlier={needsEarlier}
              restoring={restoring}
              onRestore={() => void restore(shownEntry)}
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
              onSelect={(entry) => setSelected(entry.latest.id)}
              timeZone={timeZone}
            />
          </aside>
        ) : panel === "ask" && mode === "edit" && proposal === null ? (
          <aside className="eulen-writer-aside">
            <AskPanelHere
              entitled={entitled}
              busy={askBusy}
              failure={askFailure}
              onAsk={(instruction, target) => void ask(instruction, target)}
              onClose={() => {
                setPanel(null);
                editor.tf.focus();
              }}
            />
          </aside>
        ) : null}
      </div>
      {linkOpen ? (
        <LinkDialog
          open={linkOpen}
          onOpenChange={setLinkOpen}
          initial={currentLink(editor)?.url ?? ""}
          selection={linkSelection}
        />
      ) : null}
    </Plate>
  );
}

/**
 * Where the cursor rests on cited text, the passage it rests on, said beside the text (and announced):
 * the evidence is reachable without a pointer (02-direction §6.5). The page is the source's own
 * locator, kept in its own digits (FRONTEND_TECH_STACK.md §5.4).
 */
function CitationNote() {
  const t = useT();
  const citation = useEditorSelector(
    (current) => {
      const marks = current.api.marks();
      if (marks === null || !("citation" in marks)) return null;
      return citationSchema.safeParse(marks.citation).data ?? null;
    },
    [],
    { equalityFn: (a, b) => a?.chunk_id === b?.chunk_id && a?.quote === b?.quote },
  );
  return (
    <p className="eulen-writer-cited-note" aria-live="polite">
      {citation === null
        ? null
        : citation.page === null || citation.page === undefined
          ? t("writer.cited", { quote: isolate(citation.quote) })
          : t("writer.citedPage", { quote: isolate(citation.quote), page: String(citation.page) })}
    </p>
  );
}

/** The Ask panel, inside the editor's provider, so it knows the block the cursor is in. */
function AskPanelHere(props: Omit<Parameters<typeof AskPanel>[0], "caret">) {
  const caret = useEditorSelector((current) => caretBlock(current), [], {
    equalityFn: (a, b) => a?.index === b?.index && a?.start === b?.start,
  });
  return <AskPanel {...props} caret={caret} />;
}

/** A document open for editing: its header, and the editing area under it. */
function OpenDocument({
  document,
  content,
  userId,
}: {
  document: WriterDocument;
  content: DocContent;
  userId: string;
}) {
  const t = useT();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const storageKey = unsavedKey(userId, document.id);
  const [setup] = useState(() => {
    const storage = typeof sessionStorage === "undefined" ? null : sessionStorage;
    const kept = readKept(storage, storageKey);
    const autosave = new Autosave(
      {
        save: (next, version) => saveContent(client, document.id, next, version),
        fetch: () => fetchDocument(client, document.id),
        contentOf: docContentOf,
        storage,
        storageKey,
        online: () => navigator.onLine,
        onOnline: (listener) => {
          window.addEventListener("online", listener);
          return () => window.removeEventListener("online", listener);
        },
        // The cache of the document follows every version stored, so reopening it opens it as it is.
        onStored: (stored) =>
          queryClient.setQueryData<WriterDocument>(documentKey(stored.id), (previous) =>
            previous === undefined ? stored : { ...stored, title: previous.title },
          ),
      },
      { version: kept?.version ?? document.version, content },
    );
    return { autosave, kept };
  });
  const { autosave } = setup;
  const state = useSyncExternalStore(autosave.subscribe, autosave.getState, autosave.getState);
  const [generation, setGeneration] = useState({ key: 0, content: setup.kept?.content ?? content });
  const [mode, setMode] = useState<Mode>("edit");
  const [panel, setPanel] = useState<"ask" | null>(null);
  const [settling, setSettling] = useState(false);
  // Asking Eulen is under way: the panel stays open until the answer comes, so a failure is seen.
  const [asking, setAsking] = useState(false);
  // Suggestions: one made in this visit, those decided, and one found stale on accepting; a suggestion
  // still waiting from an earlier visit is picked up from the backend's list (A §8.4).
  const open = useOpenProposals(document.id);
  const [made, setMade] = useState<Proposal | null>(null);
  const [staleMade, setStaleMade] = useState<Proposal | null>(null);
  const [handled, setHandled] = useState<ReadonlySet<string>>(() => new Set());
  const waiting = open.data?.find((each) => !handled.has(each.id)) ?? null;
  const waitingReadable = waiting !== null && proposedContent(waiting) !== null;
  const waitingFits = waitingReadable && waiting.base_version === autosave.currentVersion();
  const proposal = made ?? (waitingFits ? waiting : null);
  const stale = staleMade ?? (made === null && waiting !== null && !waitingFits ? waiting : null);
  // A suggestion this page cannot read is said to be so, not to be out of date.
  const staleReason: "version" | "unreadable" =
    stale !== null && proposedContent(stale) === null ? "unreadable" : "version";
  const onProposal = (event: ProposalEvent) => {
    if (event.kind === "made") {
      setMade(event.proposal);
      return;
    }
    setMade(null);
    setHandled((previous) => new Set(previous).add(event.proposal.id));
    setStaleMade(event.kind === "stale" ? event.proposal : null);
  };

  // Started while the screen shows the document, stopped when it goes (StrictMode may do both twice).
  // Writing kept from an earlier visit in this tab is saved once, at the start (or met as a conflict).
  const keptSent = useRef(false);
  useEffect(() => {
    autosave.start();
    if (setup.kept !== null && !keptSent.current) {
      keptSent.current = true;
      autosave.edit(setup.kept.content);
      void autosave.flush();
    }
  }, [autosave, setup.kept]);

  // Leaving sends what is waiting; closing the tab with something unsaved asks first.
  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      autosave.persist();
      if (!autosave.isClean()) event.preventDefault();
    };
    const pageHide = () => autosave.persist();
    window.addEventListener("beforeunload", beforeUnload);
    window.addEventListener("pagehide", pageHide);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      window.removeEventListener("pagehide", pageHide);
      autosave.dispose();
      void refreshLists(queryClient, document.id);
    };
  }, [autosave, queryClient, document.id]);

  const reset = useCallback(
    (next: WriterDocument, nextContent: DocContent) => {
      autosave.reset(next, nextContent);
      queryClient.setQueryData(documentKey(next.id), next);
      setGeneration((previous) => ({ key: previous.key + 1, content: nextContent }));
    },
    [autosave, queryClient],
  );

  const settle = async (choice: "mine" | "theirs") => {
    setSettling(true);
    try {
      if (choice === "mine") {
        if (!(await autosave.keepMine()))
          toast({ status: "failure", title: t("writer.conflict.failed"), id: "writer-conflict" });
      } else {
        const result = await autosave.takeTheirs();
        const theirs = result === null ? null : docContentOf(result);
        if (result !== null && theirs !== null) reset(result, theirs);
        else
          toast({ status: "failure", title: t("writer.conflict.failed"), id: "writer-conflict" });
      }
    } finally {
      setSettling(false);
    }
  };

  const openHistory = async () => {
    if (mode === "history") {
      setMode("edit");
      return;
    }
    await autosave.flush();
    setPanel(null);
    setMode("history");
  };

  return (
    <div className="eulen-settings-page eulen-writer-page">
      <div className="eulen-writer-doc">
        <header className="eulen-writer-header">
          <Title document={document} />
          <div className="eulen-writer-header-row">
            <SaveStatus state={state} />
            <div className="eulen-writer-actions">
              <Button
                variant="accent"
                size="sm"
                aria-pressed={panel === "ask"}
                disabled={mode !== "edit" || proposal !== null || asking}
                onClick={() => setPanel(panel === "ask" ? null : "ask")}
              >
                {t("writer.ask.open")}
              </Button>
              <Button
                variant="outline"
                size="sm"
                aria-pressed={mode === "history"}
                disabled={proposal !== null}
                leadingIcon={<HistoryIcon strokeWidth={2} />}
                onClick={() => void openHistory()}
              >
                {t("writer.history.open")}
              </Button>
              <DownloadMenu
                document={document}
                before={() => autosave.flush().then((ok) => ok || autosave.isClean())}
              />
              <MoreMenu document={document} />
            </div>
          </div>
        </header>
        {state.kind === "conflict" ? (
          <Banner
            tone="warning"
            action={
              <span className="eulen-writer-banner-actions">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={settling}
                  onClick={() => void settle("theirs")}
                >
                  {t("writer.conflict.theirs")}
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  loading={settling}
                  onClick={() => void settle("mine")}
                >
                  {t("writer.conflict.mine")}
                </Button>
              </span>
            }
          >
            <strong>{t("writer.conflict.title")}</strong> {t("writer.conflict.body")}
          </Banner>
        ) : state.kind === "refused" ? (
          <Banner
            tone="failure"
            action={
              <Button variant="outline" size="sm" onClick={() => autosave.retryNow()}>
                {t("writer.status.retry")}
              </Button>
            }
          >
            {refusalWords(t, state)}
          </Banner>
        ) : state.kind === "offline" ? (
          <Banner
            tone="warning"
            action={
              <Button variant="outline" size="sm" onClick={() => autosave.retryNow()}>
                {t("writer.status.retry")}
              </Button>
            }
          >
            {t("writer.status.offline")}
          </Banner>
        ) : null}
        <EditingArea
          key={generation.key}
          document={document}
          content={generation.content}
          autosave={autosave}
          state={state}
          mode={mode}
          setMode={setMode}
          panel={panel}
          setPanel={setPanel}
          onReset={reset}
          proposal={proposal}
          stale={stale}
          staleReason={staleReason}
          onProposal={onProposal}
          settling={settling}
          onAsking={setAsking}
        />
      </div>
    </div>
  );
}

/** A document this page cannot edit: said so, with its download. */
function Unsupported({
  document,
  kind,
}: {
  document: WriterDocument;
  kind: "kind" | "unreadable";
}) {
  const t = useT();
  return (
    <div className="eulen-settings-page eulen-writer-page">
      <div className="eulen-writer-doc">
        <header className="eulen-writer-header">
          <h1 className="eulen-writer-title" dir="auto">
            {document.title}
          </h1>
          <p className="eulen-writer-muted">{kindWords(t, document.kind)}</p>
        </header>
        <StateMessage
          tone="unavailable"
          title={t("writer.doc.unsupported.title")}
          description={t(
            kind === "kind" ? "writer.doc.unsupported.body" : "writer.doc.unreadable.body",
          )}
          headingLevel={2}
          action={<DownloadMenu document={document} before={() => Promise.resolve(true)} />}
        />
      </div>
    </div>
  );
}

function DocumentPage({ documentId }: { documentId: string }) {
  const t = useT();
  const renderLink = useRouterAnchor();
  const session = useSession();
  const query = useDocument(documentId);
  const content = useMemo(
    () => (query.data === undefined ? null : docContentOf(query.data)),
    [query.data],
  );

  // Opened only from a read made now: a copy cached earlier in the visit may be out of date.
  if (query.isPending || (!query.isFetchedAfterMount && query.isFetching)) {
    return (
      <div className="eulen-settings-page eulen-writer-page" aria-busy="true">
        <div className="eulen-writer-doc">
          <output className="eulen-visually-hidden">{t("writer.doc.loading")}</output>
          <Placeholder variant="lines" count={10} />
        </div>
      </div>
    );
  }
  if (query.isError) {
    const missing = query.error instanceof ApiError && query.error.status === 404;
    return (
      <div className="eulen-settings-page eulen-writer-page">
        <div className="eulen-writer-doc">
          <StateMessage
            tone={missing ? "unavailable" : "failure"}
            title={t(missing ? "writer.doc.missing.title" : "writer.doc.failed.title")}
            {...(missing ? { description: t("writer.doc.missing.body") } : {})}
            reference={
              !missing && query.error instanceof ApiError ? query.error.correlationId : null
            }
            headingLevel={1}
            action={
              missing ? (
                <ButtonLink href="/writer" render={renderLink} variant="outline">
                  {t("writer.doc.missing.back")}
                </ButtonLink>
              ) : (
                <Button variant="outline" onClick={() => void query.refetch()}>
                  {t("writer.tryAgain")}
                </Button>
              )
            }
          />
        </div>
      </div>
    );
  }
  const document = query.data;
  if (document.kind !== "doc") return <Unsupported document={document} kind="kind" />;
  if (content === null) return <Unsupported document={document} kind="unreadable" />;
  if (session.status !== "signed_in") return null;
  return (
    <OpenDocument key={document.id} document={document} content={content} userId={session.userId} />
  );
}

/** `/writer/$documentId` (32-writer.md §4.2): one document, written with Eulen beside it. */
export function DocumentScreen({ documentId }: { documentId: string }) {
  return (
    <WriterI18n>
      <DocumentPage documentId={documentId} />
    </WriterI18n>
  );
}
