import { useQueryClient } from "@tanstack/react-query";
import { Ellipsis, FileDown, History as HistoryIcon, PenLine, Trash2 } from "lucide-react";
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
import { failureToast } from "../chat/failures";
import {
  fetchDocument,
  type Proposal,
  renameDocument,
  saveContent,
  type WriterDocument,
} from "./api";
import { EXPORT_FORMATS, useDeleteDocument, useDocumentExport } from "./actions";
import { Autosave, readKept, type SaveState } from "./autosave";
import { LIMITS } from "./content";
import { DOC_EDITOR } from "./DocEditor";
import { documentKey, refreshLists, useDocument, useOpenProposals } from "./queries";
import { SHEET_EDITOR } from "./SheetEditor";
import { SHEET_LIMITS } from "./sheet";
import { SLIDES_EDITOR } from "./SlidesEditor";
import { SLIDES_LIMITS } from "./slides";
import { unsavedKey } from "./unsaved";
import { WriterI18n } from "./WriterI18n";
import { isolate, kindWords, type T, useT } from "./words";
import type { KindEditor, Mode, ProposalEvent } from "./Workspace";
import "./writer.css";

/** What the status line says for a save state, in words; null where nothing needs saying. */
function statusWords(t: T, state: SaveState): string | null {
  if (state.kind === "saved") return t("writer.status.saved");
  if (state.kind === "pending" || state.kind === "saving") return t("writer.status.saving");
  if (state.kind === "offline") return t("writer.status.offline");
  if (state.kind === "refused") return t("writer.status.refused");
  return null;
}

/** Why a save was refused, in words the student can act on. */
function refusalWords(t: T, state: Extract<SaveState, { kind: "refused" }>, kind: string): string {
  const problem = state.problem;
  if (problem !== null) {
    switch (problem.kind) {
      case "headingTooLong":
        return t("writer.refused.headingTooLong", { max: LIMITS.headingText });
      case "paragraphTooComplex":
        return t("writer.refused.paragraphTooComplex");
      case "tooManyBlocks":
        return t("writer.refused.tooManyBlocks", { max: LIMITS.blocks });
      case "tooManySlides":
        return t("writer.refused.tooManySlides", { max: SLIDES_LIMITS.slides });
      case "slideTitleTooLong":
        return t("writer.refused.slideTitleTooLong", {
          n: problem.position,
          max: SLIDES_LIMITS.title,
        });
      case "tooManyBullets":
        return t("writer.refused.tooManyBullets", {
          n: problem.position,
          max: SLIDES_LIMITS.bullets,
        });
      case "notesTooLong":
        return t("writer.refused.notesTooLong", { n: problem.position, max: SLIDES_LIMITS.notes });
      case "tooManyTabs":
        return t("writer.refused.tooManyTabs", { max: SHEET_LIMITS.tabs });
      case "tabNameInvalid":
        return t("writer.refused.tabNameInvalid", {
          name: isolate(problem.name),
          max: SHEET_LIMITS.tabName,
        });
      case "tabNameTaken":
        return t("writer.refused.tabNameTaken", { name: isolate(problem.name) });
      case "tooManyCells":
        return t("writer.refused.tooManyCells", {
          name: isolate(problem.name),
          max: SHEET_LIMITS.cellsPerTab,
        });
      case "cellTooLong":
        return t("writer.refused.cellTooLong", {
          name: isolate(problem.name),
          cell: isolate(problem.where),
          max: SHEET_LIMITS.cellText,
        });
      case "formulaTooLong":
        return t("writer.refused.formulaTooLong", {
          name: isolate(problem.name),
          cell: isolate(problem.where),
          max: SHEET_LIMITS.formula,
        });
      case "cellUnsaveable":
        return t("writer.refused.cellUnsaveable", {
          name: isolate(problem.name),
          cell: isolate(problem.where),
        });
      case "sheetTooWide":
        return t("writer.refused.sheetTooWide", { name: isolate(problem.name) });
    }
  }
  const error = state.error;
  if (error?.code === "not_entitled") return t("writer.refused.notEntitled");
  if (error?.status === 413) return t("writer.refused.tooLarge");
  // A spreadsheet's content the backend refuses after the checks above is a formula it cannot read or
  // does not accept (`validate_formula`), the one rule the client leaves to it (A §17.2).
  if (error?.status === 422) {
    return t(kind === "sheet" ? "writer.refused.invalidSheet" : "writer.refused.invalid");
  }
  if (error?.status === 404) return t("writer.refused.gone");
  return error?.serverMessage ?? t("writer.refused.generic");
}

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

/** A document open for editing: its header, and the editing area under it. */
function OpenDocument<C, U>({
  document,
  content,
  userId,
  editor,
  locked,
}: {
  document: WriterDocument;
  content: C;
  userId: string;
  editor: KindEditor<C, U>;
  /** The plan cannot edit this kind (A §17.1): shown read-only, with why and a way to the plans. */
  locked: boolean;
}) {
  const t = useT();
  const renderLink = useRouterAnchor();
  const { kind, Area } = editor;
  const client = useApiClient();
  const queryClient = useQueryClient();
  const storageKey = unsavedKey(userId, document.id);
  const [setup] = useState(() => {
    const storage = typeof sessionStorage === "undefined" ? null : sessionStorage;
    const kept = locked ? null : readKept(storage, storageKey, kind.parse);
    const autosave = new Autosave<C>(
      {
        kind,
        save: (next, version) => saveContent(client, document.id, next, version),
        fetch: () => fetchDocument(client, document.id),
        contentOf: (stored) => kind.parse(stored.content),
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
  const waitingReadable = waiting !== null && kind.parse(waiting.content) !== null;
  // On a plan that cannot edit this kind, a suggestion cannot be applied (the backend refuses it), so it
  // is offered only to discard, never to review (A §17.1).
  const waitingFits =
    !locked && waitingReadable && waiting.base_version === autosave.currentVersion();
  const proposal = made ?? (waitingFits ? waiting : null);
  const stale = staleMade ?? (made === null && waiting !== null && !waitingFits ? waiting : null);
  // A suggestion this page cannot read is said to be so, not to be out of date.
  const staleReason: "version" | "unreadable" | "locked" =
    stale !== null && kind.parse(stale.content) === null
      ? "unreadable"
      : locked
        ? "locked"
        : "version";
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
    (next: WriterDocument, nextContent: C) => {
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
        const theirs = result === null ? null : kind.parse(result.content);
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
                disabled={locked || mode !== "edit" || proposal !== null || asking}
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
        {locked ? (
          <Banner
            tone="info"
            action={
              <ButtonLink href="/plans" render={renderLink} variant="outline" size="sm">
                {t("writer.ask.locked.plans")}
              </ButtonLink>
            }
          >
            <strong>{t("writer.locked.title")}</strong> <LockedWords kind={document.kind} />
          </Banner>
        ) : state.kind === "conflict" ? (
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
            {refusalWords(t, state, document.kind)}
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
        <Area
          key={generation.key}
          locked={locked}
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

/** Why a kind the plan cannot edit is shown read-only (A §17.1). */
function LockedWords({ kind }: { kind: string }) {
  const t = useT();
  return t(kind === "sheet" ? "writer.locked.sheet" : "writer.locked.slides");
}

/**
 * A document of a kind this app edits, opened with that kind's editor: its content read as the kind
 * reads it, or said to be unreadable here.
 */
function Opened<C, U>({
  document,
  editor,
  userId,
  writerAccess,
}: {
  document: WriterDocument;
  editor: KindEditor<C, U>;
  userId: string;
  writerAccess: string | undefined;
}) {
  const content = useMemo(() => editor.kind.parse(document.content), [editor, document.content]);
  if (content === null) return <Unsupported document={document} kind="unreadable" />;
  return (
    <OpenDocument
      key={document.id}
      document={document}
      content={content}
      userId={userId}
      editor={editor}
      // While the plan is not yet known, editing is offered; the backend refuses what the plan does not
      // include, and the save banner says so.
      locked={document.kind !== "doc" && writerAccess === "document"}
    />
  );
}

function DocumentPage({ documentId }: { documentId: string }) {
  const t = useT();
  const renderLink = useRouterAnchor();
  const session = useSession();
  const query = useDocument(documentId);
  const writerAccess = useCapabilities().data?.capabilities.writer;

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
  if (session.status !== "signed_in") return null;
  const opened = { document, userId: session.userId, writerAccess };
  if (document.kind === "doc") return <Opened {...opened} editor={DOC_EDITOR} />;
  if (document.kind === "sheet") return <Opened {...opened} editor={SHEET_EDITOR} />;
  if (document.kind === "slides") return <Opened {...opened} editor={SLIDES_EDITOR} />;
  return <Unsupported document={document} kind="kind" />;
}

/** `/writer/$documentId` (32-writer.md §4.2): one document, written with Eulen beside it. */
export function DocumentScreen({ documentId }: { documentId: string }) {
  return (
    <WriterI18n>
      <DocumentPage documentId={documentId} />
    </WriterI18n>
  );
}
