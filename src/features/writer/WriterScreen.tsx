import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import {
  Ellipsis,
  FileDown,
  History,
  Lock,
  Plus,
  Presentation,
  Search,
  Sheet,
  Trash2,
} from "lucide-react";
import { type ReactNode, type RefObject, useEffect, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button, ButtonLink } from "../../components/button";
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownSeparator,
  DropdownSub,
  DropdownSubTrigger,
  DropdownTrigger,
} from "../../components/dropdown";
import { Input } from "../../components/input";
import { Placeholder } from "../../components/placeholder";
import { Popover, PopoverContent, PopoverTrigger } from "../../components/popover";
import { StateMessage } from "../../components/state-message";
import { toast } from "../../components/toast/toast";
import { Tooltip } from "../../components/tooltip";
import { ApiError, useApiClient } from "../../lib/api";
import { useOnline } from "../../lib/network/online";
import { useCapabilities } from "../capabilities";
import { when } from "../cards/format";
import { useRouterAnchor } from "../chat/anchor";
import { failureToast } from "../chat/failures";
import { CourseFilter } from "../courses/CourseFilter";
import { RemovedDialog } from "../removed/RemovedDialog";
import { useMe } from "../preferences/usePreferences";
import { createDocument, type DocumentSummary } from "./api";
import type { EditorKind } from "./kinds";
import { emptySheet } from "./sheet";
import { emptySlides } from "./slides";
import {
  EXPORT_FORMATS,
  useDeleteDocument,
  useDocumentExport,
  useRestoreDocument,
} from "./actions";
import { validateWriterSearch, type WriterSearch } from "./search";
import { useDocumentItems } from "./useDocumentItems";
import { documentKey, flatten, refreshLists, useDocuments, useRemovedDocuments } from "./queries";
import { WriterI18n } from "./WriterI18n";
import { isolate } from "../../lib/i18n/isolate";
import { kindWords, useT } from "./words";
import "./writer.css";

/**
 * One document in the list: its title as the row's link, then its kind and when it was last edited, and
 * its menu beside the link: what can be done with it, Download in the formats of its kind, and Delete.
 */
function DocumentRow({ document, now }: { document: DocumentSummary; now: number }) {
  const t = useT();
  const intl = useIntl();
  const timeZone = useMe().data?.timezone ?? undefined;
  const remove = useDeleteDocument();
  const exportDocument = useDocumentExport();
  const formats = EXPORT_FORMATS[document.kind] ?? [];
  const kind = kindWords(t, document.kind);
  const trigger = useRef<HTMLButtonElement>(null);
  const own = useDocumentItems(document, trigger, null);
  return (
    <li className="eulen-writer-row">
      <Link
        to="/writer/$documentId"
        params={{ documentId: document.id }}
        className="eulen-writer-row-link"
      >
        <span className="eulen-writer-row-title" dir="auto">
          {document.title}
        </span>
        <span className="eulen-writer-row-details">
          {[kind, t("writer.row.edited", { when: when(intl, document.updated_at, now, timeZone) })]
            .filter((part) => part !== null)
            .join(" · ")}
        </span>
      </Link>
      <Dropdown>
        <Tooltip label={intl.formatMessage({ id: "threadMenu.moreShort" })}>
          <DropdownTrigger
            ref={trigger}
            variant="ghost"
            size="sm"
            iconOnly
            label={t("writer.menu", { title: isolate(document.title) })}
          >
            <Ellipsis strokeWidth={2} />
          </DropdownTrigger>
        </Tooltip>
        <DropdownContent align="end" width="16rem">
          {own.items}
          {formats.length === 0 ? null : (
            <>
              <DropdownSub>
                <DropdownSubTrigger icon={<FileDown strokeWidth={2} />}>
                  {t("writer.export")}
                </DropdownSubTrigger>
                <DropdownContent width="16rem">
                  {formats.map((format) => (
                    <DropdownItem key={format} onClick={() => exportDocument(document.id, format)}>
                      {t(`writer.export.${format}`)}
                    </DropdownItem>
                  ))}
                </DropdownContent>
              </DropdownSub>
            </>
          )}
          <DropdownSeparator />
          <DropdownItem
            icon={<Trash2 strokeWidth={2} />}
            variant="destructive"
            onClick={() => remove(document.id, document.title, false)}
          >
            {t("writer.delete")}
          </DropdownItem>
        </DropdownContent>
      </Dropdown>
      {own.picker}
    </li>
  );
}

/**
 * Starts a new document of a kind and opens it. A document needs a title, so it starts with the
 * interface's "Untitled …", which the student renames in place; it is never invented from their text.
 * Where the list shows one course, what is started there is filed under it.
 */
function NewButton({ kind, course }: { kind: EditorKind; course: string | null }) {
  const t = useT();
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const start = () => {
    setBusy(true);
    const [title, content] =
      kind === "sheet"
        ? [t("writer.untitled.sheet"), emptySheet(t("writer.sheet.tabName", { n: 1 }))]
        : kind === "slides"
          ? [t("writer.untitled.slides"), emptySlides()]
          : [t("writer.untitled"), { blocks: [] }];
    createDocument(client, kind, title, content, course).then(
      (document) => {
        queryClient.setQueryData(documentKey(document.id), document);
        void refreshLists(queryClient);
        void navigate({ to: "/writer/$documentId", params: { documentId: document.id } });
      },
      (error: unknown) => {
        setBusy(false);
        toast(failureToast(error, intl, t("writer.new.failed"), start, `writer-new-${kind}`));
      },
    );
  };
  return (
    <Button
      variant={kind === "doc" ? "primary" : "outline"}
      leadingIcon={ICONS[kind]}
      loading={busy}
      onClick={start}
    >
      {t(LABELS[kind])}
    </Button>
  );
}

const ICONS: Record<EditorKind, ReactNode> = {
  doc: <Plus strokeWidth={2} />,
  sheet: <Sheet strokeWidth={2} />,
  slides: <Presentation strokeWidth={2} />,
};
const LABELS = {
  doc: "writer.new",
  sheet: "writer.new.sheet",
  slides: "writer.new.slides",
} as const;

/**
 * A kind the plan does not include (A §17.1, W17; 20-chat.md C9): shown, with a lock, and explained in
 * place where the student reached for it, with a way to the plans. Never hidden.
 */
function LockedNewButton({ kind }: { kind: "sheet" | "slides" }) {
  const t = useT();
  const renderLink = useRouterAnchor();
  const label = t(LABELS[kind]);
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            leadingIcon={ICONS[kind]}
            aria-label={t("writer.new.locked.name", { label })}
          >
            <span>{label}</span>
            <Lock className="eulen-writer-lock" strokeWidth={2} aria-hidden="true" />
          </Button>
        }
      />
      <PopoverContent
        title={t("writer.new.locked.title")}
        description={t("writer.new.locked.body")}
      >
        <ButtonLink href="/plans" render={renderLink} variant="outline" size="sm">
          {t("writer.ask.locked.plans")}
        </ButtonLink>
      </PopoverContent>
    </Popover>
  );
}

/**
 * The three kinds a student can start: a document on every plan; a spreadsheet and slides where the
 * plan's `writer` reaches past `document` (the backend's own rule), shown locked where it does not.
 * While the plan is not yet known they are offered, and the backend refuses what it does not include.
 */
function NewButtons({ course }: { course: string | null }) {
  const access = useCapabilities().data?.capabilities.writer;
  const locked = access === "document";
  return (
    <>
      <NewButton kind="doc" course={course} />
      {locked ? <LockedNewButton kind="sheet" /> : <NewButton kind="sheet" course={course} />}
      {locked ? <LockedNewButton kind="slides" /> : <NewButton kind="slides" course={course} />}
    </>
  );
}

/** How long typing rests before the search is asked for, as the Library's does (26-library.md §5). */
const SEARCH_DELAY_MS = 300;

/** The address of a search: what is empty is left out of it. */
function searchOf(q: string, course: string | null): WriterSearch {
  return { ...(q === "" ? {} : { q }), ...(course === null ? {} : { course }) };
}

/** How many deleted documents the backend lists (`REMOVED_LIMIT`). */
const MAX_REMOVED = 100;

/** The documents deleted lately, each with Bring back. */
function Removed({
  onClose,
  finalFocus,
}: {
  onClose: () => void;
  finalFocus: RefObject<HTMLElement | null>;
}) {
  const t = useT();
  const intl = useIntl();
  const query = useRemovedDocuments(true);
  const restore = useRestoreDocument();
  return (
    <RemovedDialog
      entries={(query.data ?? []).map((document) => ({
        id: document.id,
        title: document.title,
        kind: kindWords(t, document.kind),
        deletedAt: document.deleted_at,
      }))}
      pending={query.isPending}
      failed={query.isError && query.data === undefined}
      onRetry={() => void query.refetch()}
      onRestore={(entry) => restore(entry.id, entry.title)}
      onClose={onClose}
      finalFocus={finalFocus}
      words={{
        title: t("writer.removed.title"),
        description: t("writer.removed.body", { max: MAX_REMOVED }),
        empty: t("writer.removed.empty"),
        failed: t("writer.removed.failed"),
        tryAgain: t("writer.tryAgain"),
        restore: t("writer.removed.restore"),
        restoreNamed: (title) => t("writer.removed.restore.label", { title: isolate(title) }),
        deleted: (at) => t("writer.removed.when", { when: at }),
        close: intl.formatMessage({ id: "modal.close" }),
      }}
    />
  );
}

function Documents() {
  const t = useT();
  const navigate = useNavigate();
  // Checked again here, so the page reads the same words wherever it is drawn.
  const { q = "", course = null } = validateWriterSearch(useSearch({ strict: false }));
  const [typed, setTyped] = useState(q);
  const [removed, setRemoved] = useState(false);
  const removedButton = useRef<HTMLButtonElement>(null);
  const filtered = q !== "" || course !== null;

  const show = (next: WriterSearch) =>
    void navigate({ to: "/writer", search: next, replace: true });

  // Typing rests, then the search goes into the address (replaced, so Back leaves the page).
  useEffect(() => {
    const next = typed.trim();
    if (next === q) return undefined;
    const timer = setTimeout(() => {
      void navigate({ to: "/writer", search: searchOf(next, course), replace: true });
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [typed, q, course, navigate]);

  // The address changed some other way (Back, a link): the field follows it, during this render.
  const [followed, setFollowed] = useState(q);
  if (followed !== q) {
    setFollowed(q);
    if (q !== typed.trim()) setTyped(q);
  }
  const online = useOnline();
  const [now] = useState(() => Date.now());
  const query = useDocuments({ q, course });
  const documents = flatten(query.data);

  let body;
  if (query.isPending) {
    body = <Placeholder variant="rows" count={6} />;
  } else if (query.isError && query.data === undefined) {
    body = (
      <StateMessage
        tone="failure"
        title={t("writer.failed.title")}
        reference={query.error instanceof ApiError ? query.error.correlationId : null}
        headingLevel={2}
        action={
          <Button variant="outline" onClick={() => void query.refetch()}>
            {t("writer.tryAgain")}
          </Button>
        }
      />
    );
  } else if (documents.length === 0 && !query.hasNextPage && filtered) {
    body = (
      <StateMessage
        tone="empty"
        character="idle"
        title={t("writer.none.title")}
        description={t(q === "" ? "writer.none.course" : "writer.none.body")}
        headingLevel={2}
        action={
          <Button
            variant="outline"
            onClick={() => {
              setTyped("");
              show({});
            }}
          >
            {t("writer.none.clear")}
          </Button>
        }
      />
    );
  } else if (documents.length === 0 && !query.hasNextPage) {
    body = (
      <StateMessage
        tone="empty"
        title={t("writer.empty.title")}
        description={t("writer.empty.body")}
        headingLevel={2}
      />
    );
  } else {
    body = (
      <>
        <ul className="eulen-writer-list-rows" aria-label={t("writer.list.label")}>
          {documents.map((document) => (
            <DocumentRow key={document.id} document={document} now={now} />
          ))}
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

  return (
    <div className="eulen-settings-page eulen-writer-page">
      <div className="eulen-writer-column">
        <div className="eulen-writer-toolbar-row">
          <NewButtons course={course} />
        </div>
        <div className="eulen-writer-toolbar-row">
          {filtered || typed !== "" || documents.length > 0 ? (
            <Input
              type="search"
              className="eulen-writer-search"
              aria-label={t("writer.search.label")}
              placeholder={t("writer.search.label")}
              leadingIcon={<Search strokeWidth={2} />}
              value={typed}
              maxLength={200}
              dir="auto"
              onValueChange={setTyped}
              onKeyDown={(event) => {
                if (event.key === "Escape" && typed !== "") {
                  event.preventDefault();
                  setTyped("");
                }
              }}
            />
          ) : null}
          <CourseFilter value={course} onChange={(next) => show(searchOf(q, next))} />
          <Button
            ref={removedButton}
            variant="ghost"
            size="sm"
            leadingIcon={<History strokeWidth={2} />}
            onClick={() => setRemoved(true)}
          >
            {t("writer.removed.open")}
          </Button>
        </div>
        {/* Always there, so a change of its words is heard, once the whole answer is known. */}
        <output className="eulen-visually-hidden">
          {filtered && query.isSuccess && !query.isFetching && !query.hasNextPage
            ? t("writer.search.count", { count: documents.length })
            : null}
        </output>
        {online ? null : <output className="eulen-writer-offline">{t("writer.offline")}</output>}
        {body}
      </div>
      {removed ? <Removed onClose={() => setRemoved(false)} finalFocus={removedButton} /> : null}
    </div>
  );
}

/** `/writer` (32-writer.md §4.1): the student's documents, most recently edited first. */
export function WriterScreen() {
  return (
    <WriterI18n>
      <Documents />
    </WriterI18n>
  );
}
