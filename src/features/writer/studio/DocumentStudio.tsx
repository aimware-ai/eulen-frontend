import { useQueryClient } from "@tanstack/react-query";
import { Navigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  Ellipsis,
  FileDown,
  History as HistoryIcon,
  PenLine,
  Trash2,
  X,
} from "lucide-react";
import type { TRange } from "platejs";
import {
  Plate,
  PlateContent,
  useEditorRef,
  useEditorSelector,
  usePlateEditor,
} from "platejs/react";
import { type ReactNode, useCallback, useDeferredValue, useMemo, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Banner } from "../../../components/banner";
import { Button, ButtonLink, IconButton } from "../../../components/button";
import {
  Dropdown,
  DropdownContent,
  DropdownGroup,
  DropdownItem,
  DropdownSeparator,
  DropdownTrigger,
} from "../../../components/dropdown";
import { InlineRename } from "../../../components/inline-rename";
import { Placeholder } from "../../../components/placeholder";
import { Select } from "../../../components/select";
import { Sheet } from "../../../components/sheet";
import { StateMessage } from "../../../components/state-message";
import { toast } from "../../../components/toast/toast";
import { Tooltip } from "../../../components/tooltip";
import { ApiError, useApiClient } from "../../../lib/api";
import { useSession } from "../../../lib/auth";
import { useLocale } from "../../../lib/i18n/preference";
import { useInlineSizeRem, useMediaQuery } from "../../../lib/layout/media";
import { useRouterAnchor } from "../../chat/anchor";
import { failureToast } from "../../chat/failures";
import { useMe } from "../../preferences/usePreferences";
import { EXPORT_FORMATS, useDeleteDocument, useDocumentExport } from "../actions";
import { renameDocument, type WriterDocument } from "../api";
import { AskPanel, opening } from "../AskPanel";
import type { SaveState } from "../autosave";
import { caretBlock, currentLink } from "../commands";
import {
  type Block,
  citationSchema,
  type DocContent,
  type EditorValue,
  fromEditor,
  LIMITS,
  toEditor,
} from "../content";
import { DOC_EDITOR } from "../DocEditor";
import { HistoryList, HistoryPreview } from "../HistoryPanel";
import { documentKey, refreshLists, useDocument } from "../queries";
import { ReviewView } from "../Review";
import { WRITER_PLUGINS } from "../schema";
import { handleShortcut, LinkDialog } from "../Toolbar";
import { isolate } from "../words";
import { type AreaProps, useEditingWork } from "../Workspace";
import { InBar } from "./bar";
import {
  OUTLINE_CHOICES,
  OUTLINE_KEY,
  PAGE_WIDTH_KEY,
  PAGE_WIDTHS,
  type PageWidth,
  useDeviceChoice,
} from "./device";
import { Outline } from "./Outline";
import { type DocumentSession, useDocumentSession } from "./session";
import { StudioI18n, type StudioT, useStudioT } from "./StudioI18n";
import { StudioToolbar } from "./StudioToolbar";
import { outlineOf, sectionOf, wordsIn } from "./text";
import "../writer.css";
import "./studio.css";

/**
 * A document in the workspace (37-writer-document-workspace.md): its title, save status and actions in
 * the workspace's bar; one toolbar row; the page on a desk that fills everything under it and scrolls
 * alone; the outline at the inline start and Eulen's panel or the history at the inline end; a quiet
 * strip under the page with the word count and the page's width. What it does is the Writer's
 * (32-writer.md, 31-writer-architecture.md), unchanged: only where things are is new.
 */

/** The panel sits beside the page from this width of the workspace, in rem; above it below. */
const PANEL_BESIDE_REM = 56;
/** The outline sits beside the page from this width; below, it opens as a sheet from the inline start. */
const OUTLINE_BESIDE_REM = 64;
/** Below this width the page fills the workspace edge to edge, so its width is not a choice. */
const DESK_FROM_REM = 40;

function statusWords(t: StudioT, state: SaveState): string | null {
  if (state.kind === "saved") return t("writer.status.saved");
  if (state.kind === "pending" || state.kind === "saving") return t("writer.status.saving");
  if (state.kind === "offline") return t("writer.status.offline");
  if (state.kind === "refused") return t("writer.status.refused");
  return null;
}

/** Why a save was refused, in words the student can act on (a document's reasons, 32-writer.md §9). */
function refusalWords(t: StudioT, state: Extract<SaveState, { kind: "refused" }>): string {
  const problem = state.problem;
  if (problem?.kind === "headingTooLong") {
    return t("writer.refused.headingTooLong", { max: LIMITS.headingText });
  }
  if (problem?.kind === "paragraphTooComplex") return t("writer.refused.paragraphTooComplex");
  if (problem?.kind === "tooManyBlocks") {
    return t("writer.refused.tooManyBlocks", { max: LIMITS.blocks });
  }
  const error = state.error;
  if (error?.code === "not_entitled") return t("writer.refused.notEntitled");
  if (error?.status === 413) return t("writer.refused.tooLarge");
  if (error?.status === 422) return t("writer.refused.invalid");
  if (error?.status === 404) return t("writer.refused.gone");
  return error?.serverMessage ?? t("writer.refused.generic");
}

/** The way back to the documents, first in the bar where the bar has room for it. */
function BackLink() {
  const t = useStudioT();
  const renderLink = useRouterAnchor();
  return (
    <Tooltip label={t("studio.back")} side="bottom">
      <ButtonLink
        href="/proposed/writer"
        render={renderLink}
        variant="ghost"
        size="sm"
        iconOnly
        aria-label={t("studio.back")}
      >
        <ArrowLeft strokeWidth={2} className="eulen-writer-mirror" />
      </ButtonLink>
    </Tooltip>
  );
}

/** The bar while there is no document to head it: what is happening, as the page's heading. */
function PlainBar({ text }: { text: string }) {
  return (
    <InBar>
      <BackLink />
      <h1 className="eulen-thread-header-title" dir="auto" tabIndex={-1}>
        {text}
      </h1>
    </InBar>
  );
}

/** The document's title, the page's heading, renamed in place. */
function Title({
  document,
  renaming,
  setRenaming,
  roomy,
}: {
  document: WriterDocument;
  renaming: boolean;
  setRenaming: (renaming: boolean) => void;
  /** The bar has room for Rename beside the title; where it has not, Rename is in the document's menu. */
  roomy: boolean;
}) {
  const t = useStudioT();
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const heading = useRef<HTMLHeadingElement>(null);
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
          requestAnimationFrame(() => heading.current?.focus());
        }}
      />
    );
  }
  return (
    <div className="eulen-studio-title">
      <h1 ref={heading} tabIndex={-1} className="eulen-thread-header-title" dir="auto">
        {document.title}
      </h1>
      {roomy ? (
        <Tooltip label={t("writer.title.rename")} side="bottom">
          <IconButton
            label={t("writer.title.rename")}
            variant="ghost"
            size="sm"
            onClick={() => setRenaming(true)}
          >
            <PenLine strokeWidth={2} />
          </IconButton>
        </Tooltip>
      ) : null}
    </div>
  );
}

/** The formats the document downloads in, as a menu's rows. Each saves first, so the file is the page. */
function useFormatItems(document: WriterDocument, saved: () => Promise<boolean>) {
  const t = useStudioT();
  const exportDocument = useDocumentExport();
  return (EXPORT_FORMATS[document.kind] ?? []).map((format) => (
    <DropdownItem
      key={format}
      onClick={() => {
        void saved().then((ok) => {
          if (ok) exportDocument(document.id, format);
          else {
            toast({
              status: "failure",
              title: t("writer.export.unsaved"),
              id: `writer-export-${document.id}`,
            });
          }
        });
      }}
    >
      {t(`writer.export.${format}`)}
    </DropdownItem>
  ));
}

function DownloadMenu({
  document,
  saved,
}: {
  document: WriterDocument;
  saved: () => Promise<boolean>;
}) {
  const t = useStudioT();
  const items = useFormatItems(document, saved);
  return (
    <Dropdown>
      <DropdownTrigger variant="outline" size="sm" leadingIcon={<FileDown strokeWidth={2} />}>
        {t("writer.export")}
      </DropdownTrigger>
      <DropdownContent align="end" width="16rem">
        {items}
      </DropdownContent>
    </Dropdown>
  );
}

/**
 * The document's actions at the bar's end: Ask Eulen always in sight; History, Download and Delete
 * beside it where the bar has room, and in one menu where it does not.
 */
function Actions({
  document,
  session,
  roomy,
  onRename,
}: {
  document: WriterDocument;
  session: DocumentSession<DocContent>;
  roomy: boolean;
  onRename: () => void;
}) {
  const t = useStudioT();
  const intl = useIntl();
  const remove = useDeleteDocument();
  const { mode, panel, setPanel, proposal, asking } = session;
  const formatItems = useFormatItems(document, session.saved);
  const deleteItem = (
    <DropdownItem
      icon={<Trash2 strokeWidth={2} />}
      variant="destructive"
      onClick={() => remove(document.id, document.title, true)}
    >
      {t("writer.delete")}
    </DropdownItem>
  );
  return (
    <div className="eulen-studio-actions">
      <Button
        variant="accent"
        size="sm"
        aria-pressed={panel === "ask"}
        disabled={mode !== "edit" || proposal !== null || asking}
        onClick={() => setPanel(panel === "ask" ? null : "ask")}
      >
        {t("writer.ask.open")}
      </Button>
      {roomy ? (
        <>
          <Button
            variant="outline"
            size="sm"
            aria-pressed={mode === "history"}
            disabled={proposal !== null}
            leadingIcon={<HistoryIcon strokeWidth={2} />}
            onClick={() => void session.toggleHistory()}
          >
            {t("writer.history.open")}
          </Button>
          <DownloadMenu document={document} saved={session.saved} />
        </>
      ) : null}
      <Dropdown>
        <Tooltip label={intl.formatMessage({ id: "threadMenu.moreShort" })} side="bottom">
          <DropdownTrigger
            variant="ghost"
            size="sm"
            iconOnly
            label={t("writer.menu", { title: isolate(document.title) })}
          >
            <Ellipsis strokeWidth={2} />
          </DropdownTrigger>
        </Tooltip>
        <DropdownContent align="end" width="16rem">
          {roomy ? null : (
            <>
              <DropdownItem icon={<PenLine strokeWidth={2} />} onClick={onRename}>
                {t("writer.title.rename")}
              </DropdownItem>
              <DropdownItem
                icon={<HistoryIcon strokeWidth={2} />}
                disabled={proposal !== null}
                onClick={() => void session.toggleHistory()}
              >
                {t(mode === "history" ? "writer.history.close" : "writer.history.open")}
              </DropdownItem>
              <DropdownSeparator />
              <DropdownGroup label={t("writer.export")}>{formatItems}</DropdownGroup>
              <DropdownSeparator />
            </>
          )}
          {deleteItem}
        </DropdownContent>
      </Dropdown>
    </div>
  );
}

/** What needs the student, under the toolbar and above the page: said once, with what to do about it. */
function Notices({
  session,
  onDiscardStale,
}: {
  session: DocumentSession<DocContent>;
  onDiscardStale: () => void;
}) {
  const t = useStudioT();
  const { state, autosave, settling, stale, staleReason } = session;
  const staleWords =
    staleReason === "unreadable"
      ? { title: t("writer.review.unreadable.title"), body: t("writer.review.unreadable.body") }
      : { title: t("writer.review.stale.title"), body: t("writer.review.stale.body") };
  const retry = (
    <Button variant="outline" size="sm" onClick={() => autosave.retryNow()}>
      {t("writer.status.retry")}
    </Button>
  );
  const saving =
    state.kind === "conflict" ? (
      <Banner
        tone="warning"
        action={
          <span className="eulen-writer-banner-actions">
            <Button
              variant="outline"
              size="sm"
              disabled={settling}
              onClick={() => void session.settle("theirs")}
            >
              {t("writer.conflict.theirs")}
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={settling}
              onClick={() => void session.settle("mine")}
            >
              {t("writer.conflict.mine")}
            </Button>
          </span>
        }
      >
        <strong>{t("writer.conflict.title")}</strong> {t("writer.conflict.body")}
      </Banner>
    ) : state.kind === "refused" ? (
      <Banner tone="failure" action={retry}>
        {refusalWords(t, state)}
      </Banner>
    ) : state.kind === "offline" ? (
      <Banner tone="warning" action={retry}>
        {t("writer.status.offline")}
      </Banner>
    ) : null;
  if (saving === null && stale === null) return null;
  return (
    <div className="eulen-studio-notices">
      {saving}
      {stale === null ? null : (
        <Banner
          tone="info"
          action={
            <Button variant="outline" size="sm" onClick={onDiscardStale}>
              {t("writer.review.stale.discard")}
            </Button>
          }
        >
          <strong>{staleWords.title}</strong> {staleWords.body}
        </Banner>
      )}
    </div>
  );
}

/**
 * Where the cursor rests on cited text, the passage it rests on, said in the strip under the page (and
 * announced): the evidence is reachable without a pointer (02-direction §6.5).
 */
function CitationNote() {
  const t = useStudioT();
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
    <p className="eulen-studio-cited" aria-live="polite">
      {citation === null
        ? null
        : citation.page === null || citation.page === undefined
          ? t("writer.cited", { quote: isolate(citation.quote) })
          : t("writer.citedPage", { quote: isolate(citation.quote), page: String(citation.page) })}
    </p>
  );
}

function isPageWidth(value: string | null): value is PageWidth {
  return PAGE_WIDTHS.some((width) => width === value);
}

/** The editing area for one generation of the document's content: the editor and everything around it. */
function Area({
  document,
  session,
  status,
}: {
  document: WriterDocument;
  session: DocumentSession<DocContent>;
  /** The save status, when the bar has no room for it: it is then said in the strip under the page. */
  status: ReactNode;
}) {
  const { autosave, mode, setMode, panel, setPanel, proposal } = session;
  const [value, setValue] = useState<EditorValue>(() => toEditor(session.generation.content));
  const editor = usePlateEditor({ plugins: WRITER_PLUGINS, value });
  const area: AreaProps<DocContent> = {
    document,
    content: session.generation.content,
    autosave,
    state: session.state,
    mode,
    setMode,
    panel,
    setPanel,
    onReset: session.reset,
    proposal,
    stale: session.stale,
    staleReason: session.staleReason,
    onProposal: session.onProposal,
    settling: session.settling,
    onAsking: session.setAsking,
    // Every plan writes documents (31-writer-architecture.md W1): only the other kinds can be locked.
    locked: false,
  };
  const work = useEditingWork(area, DOC_EDITOR);
  return (
    <Plate
      editor={editor}
      readOnly={work.readOnly}
      onValueChange={({ value: next }) => {
        setValue(next);
        autosave.edit(fromEditor(next));
      }}
    >
      <Inside document={document} session={session} work={work} value={value} status={status} />
    </Plate>
  );
}

/**
 * Everything around the text, inside the editor's provider: it reads where the cursor is (the outline's
 * current heading, the part an ask may be about, the cited passage).
 */
function Inside({
  document,
  session,
  work,
  value,
  status,
}: {
  document: WriterDocument;
  session: DocumentSession<DocContent>;
  work: ReturnType<typeof useEditingWork<DocContent, Block>>;
  value: EditorValue;
  status: ReactNode;
}) {
  const t = useStudioT();
  const locale = useLocale();
  const timeZone = useMe().data?.timezone ?? undefined;
  const editor = useEditorRef();
  const { autosave, mode, setMode, panel, setPanel, proposal } = session;
  const editing = mode === "edit" && proposal === null;

  const root = useRef<HTMLDivElement>(null);
  const width = useInlineSizeRem(root);
  const panelBeside = width === null || width >= PANEL_BESIDE_REM;
  const outlineBeside = width === null || width >= OUTLINE_BESIDE_REM;
  const desk = width === null || width >= DESK_FROM_REM;
  const [pageWidth, setPageWidth] = useDeviceChoice(PAGE_WIDTH_KEY, PAGE_WIDTHS, "standard");
  const [outlineKept, setOutlineKept] = useDeviceChoice(OUTLINE_KEY, OUTLINE_CHOICES, "open");
  // Beside the page, the outline is as the student left it on this device; as a sheet, it is opened
  // when wanted and closes after a heading is chosen.
  const [outlineSheet, setOutlineSheet] = useState(false);
  // A sheet hidden by the layout or by a review is closed, not waiting to come back on its own.
  if (outlineSheet && (outlineBeside || !editing)) setOutlineSheet(false);
  const outlineOpen = outlineBeside ? outlineKept === "open" : outlineSheet;
  const toggleOutline = () => {
    if (outlineBeside) setOutlineKept(outlineKept === "open" ? "closed" : "open");
    else setOutlineSheet(!outlineSheet);
  };

  // Read after the keystroke is drawn: typing never waits for the outline or the count.
  const read = useDeferredValue(value);
  const entries = useMemo(() => outlineOf(read), [read]);
  const words = useMemo(() => wordsIn(read, locale), [read, locale]);
  const caret = useEditorSelector((current) => caretBlock(current), [], {
    equalityFn: (a, b) => a?.index === b?.index && a?.start === b?.start,
  });
  const at = useEditorSelector((current) => current.selection?.anchor.path[0] ?? null, []);

  const [linkOpen, setLinkOpen] = useState(false);
  const [linkSelection, setLinkSelection] = useState<TRange | null>(null);
  const openLink = useCallback(() => {
    const link = currentLink(editor);
    if (editor.selection === null || (editor.api.isCollapsed() && link === null)) {
      toast({ title: t("writer.link.selectFirst"), id: "writer-link" });
      return;
    }
    setLinkSelection(editor.selection);
    setLinkOpen(true);
  }, [editor, t]);

  const { history, shownEntry } = work;
  const outline = (onGo?: () => void) => (
    <Outline
      entries={entries}
      current={sectionOf(entries, at)}
      {...(onGo === undefined ? {} : { onGo })}
    />
  );
  const side: ReactNode =
    mode === "history" ? (
      <aside className="eulen-studio-panel" aria-labelledby="eulen-studio-history-title">
        <div className="eulen-studio-panel-head">
          <h2 id="eulen-studio-history-title" className="eulen-writer-panel-title">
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
      <aside className="eulen-studio-panel">
        <AskPanel
          entitled={work.entitled}
          scope={{
            part:
              caret === null
                ? null
                : {
                    target: { type: "block", index: caret.index },
                    label: t("writer.ask.scope.block", { start: opening(caret.start) }),
                  },
            partNone: t("writer.ask.scope.blockNone"),
            partHelp: t("writer.ask.scope.blockHelp"),
            whole: t("writer.ask.scope.whole"),
          }}
          busy={work.askBusy}
          failure={work.askFailure}
          onAsk={(instruction, target) => void work.ask(instruction, target)}
          onClose={() => {
            setPanel(null);
            editor.tf.focus();
          }}
        />
      </aside>
    ) : null;

  return (
    <>
      <div
        className="eulen-studio"
        ref={root}
        data-panel={side === null ? undefined : panelBeside ? "beside" : "above"}
        data-desk={desk ? "" : undefined}
      >
        {editing ? (
          <StudioToolbar
            disabled={work.readOnly}
            onLink={openLink}
            outlineOpen={outlineOpen}
            onOutline={toggleOutline}
          />
        ) : null}
        <Notices session={session} onDiscardStale={() => void work.discardStale()} />
        <div className="eulen-studio-body">
          {editing && outlineBeside && outlineOpen ? (
            <nav className="eulen-studio-outline" aria-labelledby="eulen-studio-outline-title">
              <h2 id="eulen-studio-outline-title" className="eulen-studio-outline-title">
                {t("studio.outline.title")}
              </h2>
              {outline()}
            </nav>
          ) : null}
          {panelBeside ? null : side}
          <div
            className="eulen-studio-canvas"
            // While a suggestion or a version is read, nothing in the page need take focus: the page's
            // own scrolling is then reachable from the keyboard (WCAG 2.1.1).
            {...(editing
              ? {}
              : { tabIndex: 0, role: "region", "aria-label": t("writer.editor.label") })}
          >
            <div className="eulen-studio-page" data-width={pageWidth}>
              <div hidden={!editing} className="eulen-writer-surface" data-reading-text="">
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
              {proposal !== null && work.stretches !== null ? (
                <ReviewView
                  stretches={work.stretches}
                  views={DOC_EDITOR.views}
                  proposal={proposal}
                  busy={work.reviewBusy}
                  onFinish={(decisions) => void work.finishReview(decisions)}
                  onDismiss={() => void work.finishReview(new Map())}
                />
              ) : null}
              {mode === "history" && shownEntry !== null ? (
                <HistoryPreview
                  key={shownEntry.latest.id}
                  kind={DOC_EDITOR.kind}
                  views={DOC_EDITOR.views}
                  documentId={document.id}
                  entry={shownEntry}
                  isCurrent={shownEntry === history.entries[0]}
                  needsEarlier={work.needsEarlier}
                  restoring={work.restoring}
                  locked={false}
                  onRestore={() => void work.restore(shownEntry)}
                />
              ) : null}
            </div>
          </div>
          {panelBeside ? side : null}
        </div>
        <section className="eulen-studio-status" aria-label={t("studio.status.label")}>
          {status}
          <p className="eulen-studio-words">{t("studio.words", { count: words })}</p>
          {/* Only of the text being edited: a review or a version has no cursor in it. */}
          {editing ? <CitationNote /> : <span className="eulen-studio-cited" />}
          {desk ? (
            <Select
              aria-label={t("studio.width.label")}
              className="eulen-studio-width"
              variant="ghost"
              size="sm"
              value={pageWidth}
              options={PAGE_WIDTHS.map((each) => ({
                value: each,
                label: t(`studio.width.${each}`),
              }))}
              onValueChange={(next) => {
                if (isPageWidth(next)) setPageWidth(next);
              }}
            />
          ) : null}
        </section>
      </div>
      {outlineBeside ? null : (
        <Sheet
          open={outlineSheet}
          onOpenChange={setOutlineSheet}
          side="start"
          title={t("studio.outline.title")}
          closeLabel={t("studio.outline.close")}
          width="20rem"
        >
          <nav className="eulen-studio-outline-sheet" aria-label={t("studio.outline.title")}>
            {outline(() => setOutlineSheet(false))}
          </nav>
        </Sheet>
      )}
      {linkOpen ? (
        <LinkDialog
          open={linkOpen}
          onOpenChange={setLinkOpen}
          initial={currentLink(editor)?.url ?? ""}
          selection={linkSelection}
        />
      ) : null}
    </>
  );
}

/** A document open in the workspace: its place in the bar, and the editing area under it. */
function Open({
  document,
  content,
  userId,
}: {
  document: WriterDocument;
  content: DocContent;
  userId: string;
}) {
  const t = useStudioT();
  const session = useDocumentSession({ document, content, userId, kind: DOC_EDITOR.kind });
  const [renaming, setRenaming] = useState(false);
  // The bar is the workspace's, so its room is the window's: where the rail is a sheet and the bar
  // also holds its button and New chat, the title keeps the bar and the rest moves (§4.1).
  const roomy = useMediaQuery("(min-width: 60rem)", true);
  const words = statusWords(t, session.state);
  // Quiet: it changes every few seconds, so it is not announced; what needs the student is, by the
  // banner that says it (32-writer.md B7).
  const status =
    words === null ? null : (
      <p className="eulen-studio-saved" data-state={session.state.kind}>
        {words}
      </p>
    );
  return (
    <>
      <InBar>
        <div className="eulen-studio-heading">
          {roomy ? <BackLink /> : null}
          <Title document={document} renaming={renaming} setRenaming={setRenaming} roomy={roomy} />
          {roomy ? status : null}
        </div>
        <Actions
          document={document}
          session={session}
          roomy={roomy}
          onRename={() => setRenaming(true)}
        />
      </InBar>
      <Area
        key={session.generation.key}
        document={document}
        session={session}
        status={roomy ? null : status}
      />
    </>
  );
}

/** The workspace with no document to edit in it: the page, holding what there is to say. */
function Standing({ busy = false, children }: { busy?: boolean; children: ReactNode }) {
  return (
    <div className="eulen-studio" data-desk="" aria-busy={busy || undefined}>
      <div className="eulen-studio-body">
        <div className="eulen-studio-canvas">
          <div className="eulen-studio-page" data-width="standard">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

function Page({ documentId }: { documentId: string }) {
  const t = useStudioT();
  const intl = useIntl();
  const renderLink = useRouterAnchor();
  const session = useSession();
  const query = useDocument(documentId);
  const content = useMemo(
    () => (query.data?.kind === "doc" ? DOC_EDITOR.kind.parse(query.data.content) : null),
    [query.data],
  );

  // Opened only from a read made now: a copy cached earlier in the visit may be out of date.
  if (query.isPending || (!query.isFetchedAfterMount && query.isFetching)) {
    return (
      <>
        <PlainBar text={t("writer.doc.loading")} />
        <Standing busy>
          <Placeholder variant="lines" count={10} />
        </Standing>
      </>
    );
  }
  if (query.isError) {
    const missing = query.error instanceof ApiError && query.error.status === 404;
    return (
      <>
        <PlainBar text={intl.formatMessage({ id: "writer.title" })} />
        <Standing>
          <StateMessage
            tone={missing ? "unavailable" : "failure"}
            title={t(missing ? "writer.doc.missing.title" : "writer.doc.failed.title")}
            {...(missing ? { description: t("writer.doc.missing.body") } : {})}
            reference={
              !missing && query.error instanceof ApiError ? query.error.correlationId : null
            }
            headingLevel={2}
            action={
              missing ? (
                <ButtonLink href="/proposed/writer" render={renderLink} variant="outline">
                  {t("writer.doc.missing.back")}
                </ButtonLink>
              ) : (
                <Button variant="outline" onClick={() => void query.refetch()}>
                  {t("writer.tryAgain")}
                </Button>
              )
            }
          />
        </Standing>
      </>
    );
  }
  const document = query.data;
  if (session.status !== "signed_in") return null;
  // The workspace is proposed for documents first: a spreadsheet or slides open in their approved screen.
  if (document.kind !== "doc") {
    return <Navigate to="/writer/$documentId" params={{ documentId }} replace />;
  }
  if (content === null) {
    return (
      <>
        <PlainBar text={document.title} />
        <Standing>
          <StateMessage
            tone="unavailable"
            title={t("writer.doc.unsupported.title")}
            description={t("writer.doc.unreadable.body")}
            headingLevel={2}
            action={<DownloadMenu document={document} saved={() => Promise.resolve(true)} />}
          />
        </Standing>
      </>
    );
  }
  return <Open key={document.id} document={document} content={content} userId={session.userId} />;
}

/** `/proposed/writer/$documentId`: one document in the proposed workspace, for the founders' review. */
export function DocumentStudio({ documentId }: { documentId: string }) {
  return (
    <StudioI18n>
      <Page documentId={documentId} />
    </StudioI18n>
  );
}
