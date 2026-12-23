import { useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { BookUp, History, Plus, Search } from "lucide-react";
import { type DragEvent, useEffect, useMemo, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { AttachmentList, formatFileSize } from "../../components/attachment";
import { Banner } from "../../components/banner";
import { Button, ButtonLink } from "../../components/button";
import { Chip, ChipGroup } from "../../components/chip";
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownTrigger,
} from "../../components/dropdown";
import { Input } from "../../components/input";
import { Placeholder } from "../../components/placeholder";
import { Select } from "../../components/select";
import { StateMessage } from "../../components/state-message";
import { ApiError } from "../../lib/api";
import { useOnline } from "../../lib/network/online";
import { useAttachmentCapabilities } from "../attachments";
import { pickerAccept } from "../attachments/transfer";
import { FreeAnswerUsed } from "../billing/FreeAnswer";
import { useFreeAnswer } from "../capabilities";
import { useRouterAnchor } from "../chat/anchor";
import { CourseFilter } from "../courses/CourseFilter";
import { CoursePicker } from "../courses/CoursePicker";
import { usesCourses } from "../preferences/profile";
import { useMe } from "../preferences/usePreferences";
import { useItemActions } from "./actions";
import { useCitationExport } from "./exports";
import { KIND_FILTERS, type KindFilter, type LibraryItem } from "./api";
import { LibraryList } from "./LibraryList";
import {
  useLibraryCapabilities,
  useLibraryItems,
  useLibraryTags,
  useReadingItems,
} from "./queries";
import { itemsQueryOf, type LibrarySearch } from "./search";
import { RemovedItems } from "./RemovedItems";
import { uploadItem, useLibraryUploads, useUploadList } from "./uploads";
import { isolate } from "../../lib/i18n/isolate";
import { LibraryI18n } from "./LibraryI18n";
import "./library.css";

/** How long typing rests before the search is asked for (26-library.md §5). */
const SEARCH_DELAY_MS = 300;

const KIND_WORDS = {
  files: "library.kind.files",
  recordings: "library.kind.recordings",
  passages: "library.kind.passages",
  references: "library.kind.references",
} as const satisfies Record<KindFilter, string>;

/** A change to the list's search: an `undefined` value takes that key out. */
type SearchChange = { [Key in keyof LibrarySearch]?: LibrarySearch[Key] | undefined };

/** The search after a change, with the keys taken out left out, never present as `undefined`. */
function withSearch(previous: LibrarySearch, change: SearchChange): LibrarySearch {
  const next: LibrarySearch = {};
  const q = "q" in change ? change.q : previous.q;
  const kind = "kind" in change ? change.kind : previous.kind;
  const tag = "tag" in change ? change.tag : previous.tag;
  const course = "course" in change ? change.course : previous.course;
  if (q !== undefined) next.q = q;
  if (kind !== undefined) next.kind = kind;
  if (tag !== undefined) next.tag = tag;
  if (course !== undefined) next.course = course;
  return next;
}

function ListPage() {
  const intl = useIntl();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const renderLink = useRouterAnchor();
  const online = useOnline();
  const search: LibrarySearch = useSearch({ from: "/_app/library/" });
  const query = useMemo(() => itemsQueryOf(search), [search]);
  const filtered =
    query.q !== "" || query.kind !== null || query.tag !== null || query.course !== null;

  const items = useLibraryItems(query);
  const tags = useLibraryTags();
  const capabilities = useLibraryCapabilities();
  const registryQuery = useAttachmentCapabilities();
  const registry = registryQuery.data;
  // With the free answer used, a file would be refused, and so would a question about one.
  const refused = useFreeAnswer() === "used";
  const uploads = useLibraryUploads();
  const onTheirWay = useUploadList(uploads);
  const actions = useItemActions();
  const exportCitations = useCitationExport();

  const scroller = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState(query.q);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [dropping, setDropping] = useState(false);
  const dragDepth = useRef(0);
  const [removed, setRemoved] = useState(false);
  const removedButton = useRef<HTMLButtonElement>(null);
  const [filing, setFiling] = useState(false);
  const fileButton = useRef<HTMLButtonElement>(null);
  const forCourses = usesCourses(useMe().data);

  // Typing rests, then the search goes into the address (replaced, so Back leaves the Library).
  useEffect(() => {
    const next = typed.trim();
    if (next === query.q) return undefined;
    const timer = setTimeout(() => {
      void navigate({
        from: "/library/",
        to: "/library",
        search: (previous: LibrarySearch) =>
          withSearch(previous, { q: next === "" ? undefined : next }),
        replace: true,
      });
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [typed, query.q, navigate]);

  // The address changed some other way (Back, Clear): the field follows it, during this render. The
  // search the field itself sent (trimmed) leaves the field as typed, spaces and all.
  const [followed, setFollowed] = useState(query.q);
  if (followed !== query.q) {
    setFollowed(query.q);
    if (query.q !== typed.trim()) setTyped(query.q);
  }

  const list: LibraryItem[] = useMemo(() => {
    const seen = new Set<string>();
    const all: LibraryItem[] = [];
    for (const page of items.data?.pages ?? []) {
      for (const item of page.body) {
        if (seen.has(item.id)) continue;
        seen.add(item.id);
        all.push(item);
      }
    }
    return all;
  }, [items.data]);

  useReadingItems(
    list
      .filter((item) => item.ingest_status === "pending" || item.ingest_status === "processing")
      .map((item) => item.id),
    queryClient,
  );

  /** Changes the filters in the address; an `undefined` value takes one out. */
  const setFilter = (change: SearchChange) =>
    void navigate({
      from: "/library/",
      to: "/library",
      search: (previous: LibrarySearch) => withSearch(previous, change),
      replace: true,
    });

  const addFiles = (files: readonly File[]) => {
    if (registry === undefined || refused || files.length === 0) return;
    uploads.add(files, registry.accepted);
  };

  const onDrag = (event: DragEvent<HTMLDivElement>, kind: "enter" | "leave" | "over" | "drop") => {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    if (refused) return;
    if (kind === "enter") dragDepth.current += 1;
    if (kind === "leave") dragDepth.current -= 1;
    if (kind === "drop") {
      dragDepth.current = 0;
      addFiles([...event.dataTransfer.files]);
    }
    setDropping(dragDepth.current > 0);
  };

  const leaveSelecting = () => {
    setSelecting(false);
    setSelected(new Set());
  };
  // What is selected and still shown: a search or a filter that hides a row unselects it, so the count
  // and what Remove acts on never disagree.
  const selectedItems = list.filter((item) => selected.has(item.id));

  // Escape leaves Select mode, wherever focus is on the page (26-library.md §4.1).
  useEffect(() => {
    if (!selecting) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      setSelecting(false);
      setSelected(new Set());
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [selecting]);

  const tagOptions = [
    { value: "", label: intl.formatMessage({ id: "library.tag.all" }) },
    ...(tags.data?.tags ?? []).map((tag) => ({
      value: tag.name,
      label: intl.formatMessage(
        { id: "library.tag.option" },
        { tag: isolate(tag.name), count: tag.count },
      ),
    })),
  ];

  const reference = items.error instanceof ApiError ? items.error.correlationId : null;
  let body;
  if (items.isPending) {
    body = <Placeholder variant="rows" count={6} />;
  } else if (items.isError && items.data === undefined) {
    body = (
      <StateMessage
        tone="failure"
        character="failed"
        title={intl.formatMessage({ id: "library.failed.title" })}
        reference={reference}
        headingLevel={2}
        action={
          <Button variant="outline" onClick={() => void items.refetch()}>
            {intl.formatMessage({ id: "library.tryAgain" })}
          </Button>
        }
      />
    );
  } else if (list.length === 0 && filtered) {
    body = (
      <StateMessage
        tone="empty"
        character="idle"
        title={intl.formatMessage({ id: "library.none.title" })}
        description={intl.formatMessage({ id: "library.none.body" })}
        headingLevel={2}
        action={
          <Button
            variant="outline"
            onClick={() => {
              setTyped("");
              void navigate({ to: "/library", search: {}, replace: true });
            }}
          >
            {intl.formatMessage({ id: "library.none.clear" })}
          </Button>
        }
      />
    );
  } else if (list.length === 0 && onTheirWay.length === 0) {
    body = (
      <StateMessage
        tone="empty"
        title={intl.formatMessage({ id: "library.empty.title" })}
        description={intl.formatMessage({ id: "library.empty.body" })}
        character="idle"
        headingLevel={2}
        action={
          <ButtonLink href="/library/import" render={renderLink} variant="outline">
            {intl.formatMessage({ id: "library.import" })}
          </ButtonLink>
        }
      />
    );
  } else {
    body = (
      <LibraryList
        items={list}
        scroller={scroller}
        hasMore={items.hasNextPage}
        loadingMore={items.isFetchingNextPage}
        moreFailed={items.isFetchNextPageError}
        onLoadMore={() => void items.fetchNextPage()}
        selecting={selecting}
        selected={selected}
        onSelectedChange={(id, on) =>
          setSelected((all) => {
            const next = new Set(all);
            if (on) next.add(id);
            else next.delete(id);
            return next;
          })
        }
        onAsk={refused ? undefined : actions.askAbout}
        onExport={(item, format) => exportCitations({ kind: "item", id: item.id }, format)}
        filing={actions.filed}
        onRemove={(item) => void actions.remove([item])}
      />
    );
  }

  const storage = capabilities.data?.storage;
  const settled = !items.isPending && !items.isFetching && !items.hasNextPage;

  return (
    <div
      ref={scroller}
      className="eulen-settings-page eulen-library-page"
      onDragEnter={(event) => onDrag(event, "enter")}
      onDragLeave={(event) => onDrag(event, "leave")}
      onDragOver={(event) => onDrag(event, "over")}
      onDrop={(event) => onDrag(event, "drop")}
    >
      <div className="eulen-library-column">
        <div className="eulen-library-toolbar">
          <Input
            type="search"
            className="eulen-library-search"
            aria-label={intl.formatMessage({ id: "library.search.label" })}
            placeholder={intl.formatMessage({ id: "library.search.label" })}
            leadingIcon={<Search strokeWidth={2} />}
            value={typed}
            maxLength={capabilities.data?.max_query_length ?? 200}
            onValueChange={setTyped}
            onKeyDown={(event) => {
              if (event.key === "Escape" && typed !== "") {
                event.preventDefault();
                setTyped("");
              }
            }}
          />
          <Button
            leadingIcon={<Plus strokeWidth={2} />}
            disabled={registry === undefined || refused}
            onClick={() => picker.current?.click()}
          >
            {intl.formatMessage({ id: "library.add" })}
          </Button>
          <input
            ref={picker}
            type="file"
            multiple
            hidden
            accept={registry === undefined ? undefined : pickerAccept(registry.accepted)}
            onChange={(event) => {
              addFiles([...(event.currentTarget.files ?? [])]);
              event.currentTarget.value = "";
            }}
          />
          <ButtonLink
            href="/library/import"
            render={renderLink}
            variant="ghost"
            leadingIcon={<BookUp strokeWidth={2} />}
          >
            {intl.formatMessage({ id: "library.import" })}
          </ButtonLink>
        </div>

        <div className="eulen-library-filters">
          <ChipGroup aria-label={intl.formatMessage({ id: "library.kind.label" })}>
            <Chip selected={query.kind === null} onClick={() => setFilter({ kind: undefined })}>
              {intl.formatMessage({ id: "library.kind.all" })}
            </Chip>
            {KIND_FILTERS.map((kind) => (
              <Chip
                key={kind}
                selected={query.kind === kind}
                onClick={() => setFilter({ kind: query.kind === kind ? undefined : kind })}
              >
                {intl.formatMessage({ id: KIND_WORDS[kind] })}
              </Chip>
            ))}
          </ChipGroup>
          {tagOptions.length > 1 || query.tag !== null ? (
            <Select
              aria-label={intl.formatMessage({ id: "library.tag.label" })}
              size="sm"
              options={tagOptions}
              value={query.tag ?? ""}
              onValueChange={(value) =>
                setFilter({ tag: value === "" || value === null ? undefined : value })
              }
            />
          ) : null}
          <CourseFilter
            value={query.course}
            onChange={(course) => setFilter({ course: course ?? undefined })}
          />
          {list.length > 0 ? (
            <Button
              variant="ghost"
              size="sm"
              className="eulen-library-select"
              onClick={() => (selecting ? leaveSelecting() : setSelecting(true))}
            >
              {intl.formatMessage({ id: selecting ? "library.select.done" : "library.select" })}
            </Button>
          ) : null}
        </div>

        {refused ? <FreeAnswerUsed /> : null}
        {online ? null : (
          <Banner tone="warning">{intl.formatMessage({ id: "library.offline" })}</Banner>
        )}
        {online && registryQuery.isError ? (
          <Banner
            tone="warning"
            action={
              <Button variant="outline" size="sm" onClick={() => void registryQuery.refetch()}>
                {intl.formatMessage({ id: "library.tryAgain" })}
              </Button>
            }
          >
            {intl.formatMessage({ id: "library.addUnavailable" })}
          </Banner>
        ) : null}

        {onTheirWay.length > 0 ? (
          <section className="eulen-library-uploads" aria-labelledby="eulen-library-uploads">
            <h2 className="eulen-library-label" id="eulen-library-uploads">
              {intl.formatMessage({ id: "library.uploads.title" })}
            </h2>
            <AttachmentList
              label={intl.formatMessage({ id: "library.uploads.title" })}
              items={onTheirWay.map((upload) =>
                uploadItem(upload, intl, uploads.canRetry(upload.localId)),
              )}
              onRemove={(id) => uploads.remove(id)}
              onRetry={(id) => uploads.retry(id)}
            />
            {onTheirWay
              .filter((upload) => upload.stage === "existing" && upload.item !== null)
              .map((upload) => (
                <p key={upload.localId} className="eulen-library-existing">
                  <span dir="auto">{upload.name}</span>
                  <span>{intl.formatMessage({ id: "library.uploads.existing" })}</span>
                  <ButtonLink
                    href={`/library/${encodeURIComponent(upload.item?.id ?? "")}`}
                    render={renderLink}
                    variant="outline"
                    size="sm"
                    onClick={() => uploads.remove(upload.localId)}
                  >
                    {intl.formatMessage({ id: "library.uploads.open" })}
                  </ButtonLink>
                </p>
              ))}
          </section>
        ) : null}

        {/* Always there, so a change of its words is heard; it speaks once a filtered search settles
            on its whole answer (a count of only the loaded pages would claim what it has not seen). */}
        <output className="eulen-visually-hidden">
          {filtered && settled && !items.isError
            ? intl.formatMessage({ id: "library.search.count" }, { count: list.length })
            : null}
        </output>

        {body}

        <Button
          ref={removedButton}
          variant="ghost"
          size="sm"
          className="eulen-library-removed"
          leadingIcon={<History strokeWidth={2} />}
          onClick={() => setRemoved(true)}
        >
          {intl.formatMessage({ id: "library.trash.open" })}
        </Button>
        {storage === undefined ? null : (
          <p className="eulen-library-storage">
            {intl.formatMessage(
              { id: "library.storage" },
              {
                used: formatFileSize(storage.used_bytes, intl),
                allowance: formatFileSize(storage.allowance_bytes, intl),
              },
            )}
          </p>
        )}
      </div>

      {selecting ? (
        <section
          className="eulen-library-selectbar"
          aria-label={intl.formatMessage({ id: "library.select" })}
        >
          <output>
            {intl.formatMessage({ id: "library.select.count" }, { count: selectedItems.length })}
          </output>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setSelected(new Set(list.map((item) => item.id)))}
          >
            {intl.formatMessage({ id: "library.select.all" })}
          </Button>
          <Dropdown>
            <DropdownTrigger variant="outline" size="sm" disabled={selectedItems.length === 0}>
              {intl.formatMessage({ id: "library.export.citations" })}
            </DropdownTrigger>
            <DropdownContent side="top" align="end">
              {(["bibtex", "ris"] as const).map((format) => (
                <DropdownItem
                  key={format}
                  onClick={() =>
                    exportCitations(
                      { kind: "items", ids: selectedItems.map((item) => item.id) },
                      format,
                    )
                  }
                >
                  <span dir="ltr">
                    {intl.formatMessage({
                      id: format === "bibtex" ? "library.export.bibtex" : "library.export.ris",
                    })}
                  </span>
                </DropdownItem>
              ))}
            </DropdownContent>
          </Dropdown>
          {forCourses ? (
            <Button
              ref={fileButton}
              variant="outline"
              size="sm"
              disabled={selectedItems.length === 0}
              onClick={() => setFiling(true)}
            >
              {intl.formatMessage({ id: "filing.add" })}
            </Button>
          ) : null}
          <Button
            variant="destructive"
            size="sm"
            disabled={selectedItems.length === 0}
            onClick={() => {
              void actions.remove(selectedItems);
              leaveSelecting();
            }}
          >
            {intl.formatMessage({ id: "library.remove" })}
          </Button>
          <Button variant="outline" size="sm" onClick={leaveSelecting}>
            {intl.formatMessage({ id: "library.select.done" })}
          </Button>
        </section>
      ) : null}

      {filing ? (
        <CoursePicker
          title={intl.formatMessage(
            { id: "library.select.items" },
            { count: selectedItems.length },
          )}
          courses={[]}
          moving={null}
          onChoose={(course) => {
            void actions.fileAll(selectedItems, course);
            leaveSelecting();
          }}
          onClose={() => setFiling(false)}
          finalFocus={fileButton}
        />
      ) : null}
      {removed ? (
        <RemovedItems onClose={() => setRemoved(false)} finalFocus={removedButton} />
      ) : null}
      {dropping ? (
        <div className="eulen-library-drop" aria-hidden="true">
          <p>{intl.formatMessage({ id: "library.drop" })}</p>
        </div>
      ) : null}
    </div>
  );
}

/**
 * The Library's list (26-library.md §4.1, §5): search, kind, tag and course (in the address), files on their way,
 * the items newest first, Select mode, and the storage line; every state of A §14 in place.
 */
export function LibraryScreen() {
  return (
    <LibraryI18n>
      <ListPage />
    </LibraryI18n>
  );
}
