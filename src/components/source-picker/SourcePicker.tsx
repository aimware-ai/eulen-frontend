import { BookMarked, BookOpen, GraduationCap, Library, Paperclip, PenLine } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../button";
import { Checkbox, CheckboxGroup } from "../checkbox";
import { useComposerCompact } from "../composer/compact";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "../popover";
import { Radio, RadioGroup } from "../radio";
import { SearchField } from "../search-field";
import { Spinner } from "../spinner/Spinner";
import { Tabs, TabsList, TabsPanel, TabsTab } from "../tabs";
import { Tooltip } from "../tooltip";
import "./source-picker.css";

/**
 * What a question can be narrowed to (eulen-backend `ScopeKind`): files the student added to this
 * conversation, items in their Library, their Writer documents, one course of the catalogue, or what they study. One kind per
 * question: the backend narrows a turn to a set of one kind (`ScopeRequest { kind, ids }`); a course is
 * exactly one id, and what they study takes none.
 */
export type SourceKind = "attachment" | "library_item" | "document" | "course" | "course_context";

/** The kinds any number of whose sources can be chosen, as rows with checkboxes. */
type ListedKind = "attachment" | "library_item" | "document";

/** One source the student can choose: its identifier, and the words it is known by. */
export interface SourceOption {
  id: string;
  label: string;
  /** A second, quieter line: what kind of Library item it is. */
  description?: string | undefined;
}

/** What the next question is narrowed to; null is automatic, the default. */
export interface SourceSelection {
  kind: SourceKind;
  /** The sources chosen, in the order they were chosen. One for `course`; empty for `course_context`. */
  items: readonly SourceOption[];
}

/** The Library's items matching what the student searched for, as the screen fetched them. */
export interface LibrarySearch {
  query: string;
  onQueryChange: (query: string) => void;
  results: readonly SourceOption[];
  /** Files that would match are still being read: not offered yet, and the list is not empty. */
  waiting: boolean;
  /** A search is under way: the last results stay while it runs. */
  pending: boolean;
  /** The search failed; `onRetry` asks again. */
  failed: boolean;
  onRetry: () => void;
}

/**
 * The catalogue's courses to choose from (46-courses.md §4.4): the student's own study plan while
 * nothing is searched for, else what matches, from any university.
 */
export interface CourseSearch {
  query: string;
  onQueryChange: (query: string) => void;
  results: readonly SourceOption[];
  /** The plan or a search is being read: the last results stay while it runs. */
  pending: boolean;
  failed: boolean;
  onRetry: () => void;
}

/** The student's Writer documents, most recently edited first, a page at a time. */
export interface DocumentList {
  results: readonly SourceOption[];
  pending: boolean;
  failed: boolean;
  onRetry: () => void;
  /** Reads the next page; null when every document is listed. */
  onMore: (() => void) | null;
}

export interface SourcePickerProps {
  value: SourceSelection | null;
  onValueChange: (next: SourceSelection | null) => void;
  /** The student's own ready files in this conversation and in the draft, newest last. */
  files: readonly SourceOption[];
  library: LibrarySearch;
  documents: DocumentList;
  /** The catalogue's courses, or null where Courses are not for this person: the tab is then absent. */
  courses: CourseSearch | null;
  /**
   * What the student studies, as their profile declares it ("Biology · King Saud University"), or null
   * when they have declared nothing: the choice is then not offered.
   */
  course: string | null;
  /** The most sources one question can be narrowed to (eulen-backend `MAX_SCOPE_IDS`). */
  max: number;
  /** The panel opened or closed: the Library is searched only while it is open. */
  onOpenChange?: ((open: boolean) => void) | undefined;
}

const ICONS: Record<SourceKind, ReactNode> = {
  attachment: <Paperclip strokeWidth={2} />,
  library_item: <BookOpen strokeWidth={2} />,
  document: <PenLine strokeWidth={2} />,
  course: <BookMarked strokeWidth={2} />,
  course_context: <GraduationCap strokeWidth={2} />,
};

const KIND_WORDS = {
  attachment: "sourcePicker.files",
  library_item: "sourcePicker.library",
  document: "sourcePicker.documents",
  course: "sourcePicker.courses",
  course_context: "sourcePicker.course",
} as const satisfies Record<SourceKind, string>;

/** Adds or removes one source, keeping the rest in the order they were chosen. */
function toggled(
  value: SourceSelection | null,
  kind: SourceKind,
  option: SourceOption,
  on: boolean,
): SourceSelection | null {
  // Choosing in another kind starts a new set: a question is narrowed to sources of one kind.
  const items = value?.kind === kind ? value.items : [];
  const next = on
    ? [...items.filter((item) => item.id !== option.id), option]
    : items.filter((item) => item.id !== option.id);
  return next.length === 0 ? null : { kind, items: next };
}

/**
 * Sources (docs/design/components/SourcePicker.md, 20-chat.md §18, blueprint §6.7): a control in the
 * composer's bar that opens a panel to choose what the next answer comes from. Its tabs are the kinds of
 * source; in each, any number of sources up to the backend's limit. Nothing chosen is automatic, the
 * default. Choosing applies at once, as the Skills menu does; each choice shows in the composer as a
 * chip, and typing `@` stays the shortcut to the same choice.
 */
export function SourcePicker({
  value,
  onValueChange,
  files,
  library,
  documents,
  courses,
  course,
  max,
  onOpenChange,
}: SourcePickerProps) {
  const intl = useIntl();
  const compact = useComposerCompact();
  const kinds: SourceKind[] = ["attachment", "library_item", "document"];
  if (courses !== null) kinds.push("course");
  if (course !== null) kinds.push("course_context");
  const firstKind: SourceKind = files.length > 0 ? "attachment" : "library_item";
  const [tab, setTab] = useState<SourceKind>(value?.kind ?? firstKind);
  // A kind that went away (the course cleared in Settings) falls back to the first.
  const shown = kinds.includes(tab) ? tab : firstKind;

  const count = value === null ? 0 : value.kind === "course_context" ? 1 : value.items.length;
  const text = intl.formatMessage({ id: "sourcePicker.trigger" });
  // The control is named by what it shows, its words and its count (WCAG 2.5.3); its description says
  // how many are chosen in words. What is chosen is named by the chips beside the field.
  const chosen =
    count === 0 ? null : intl.formatMessage({ id: "sourcePicker.triggerChosen" }, { count });
  const chosenId = useId();
  const icon = <Library strokeWidth={2} />;

  const trigger = (
    <Button
      variant="ghost"
      size="sm"
      iconOnly={compact}
      leadingIcon={compact ? undefined : icon}
      aria-label={compact ? text : undefined}
      aria-describedby={chosen === null ? undefined : chosenId}
      className="eulen-composer-control eulen-source-picker-trigger"
      data-chosen={count > 0 ? "" : undefined}
    >
      {compact ? (
        <span className="eulen-button-icon" aria-hidden="true">
          {icon}
        </span>
      ) : (
        <>
          <span dir="auto">{text}</span>
          {/* Words and count read apart, as the name has them; the flex gap draws the space. */}
          {count > 0 ? " " : null}
          {count > 0 ? (
            <span className="eulen-source-picker-count">{intl.formatNumber(count)}</span>
          ) : null}
        </>
      )}
    </Button>
  );

  /** "Choosing here replaces…": said in a tab of another kind while sources are chosen. */
  const replaces =
    value !== null && value.kind !== shown
      ? intl.formatMessage(
          { id: "sourcePicker.replaces" },
          { kind: intl.formatMessage({ id: KIND_WORDS[value.kind] }) },
        )
      : null;

  /** At the limit in the kind chosen; another kind's rows stay free, as choosing there starts anew. */
  const fullIn = (kind: SourceKind) =>
    value !== null &&
    value.kind === kind &&
    value.kind !== "course_context" &&
    value.kind !== "course" &&
    value.items.length >= max;

  /** The rows of one kind: the chosen ones first, then the others offered, each once. */
  const rows = (kind: ListedKind, offered: readonly SourceOption[]) => {
    const picked = value?.kind === kind ? value.items : [];
    const ids = new Set(picked.map((item) => item.id));
    // What is said of a source now, where it is still listed; else what was said when it was chosen.
    const listed = new Map(offered.map((option) => [option.id, option.description]));
    return [
      ...picked.map((item) => ({ ...item, description: listed.get(item.id) ?? item.description })),
      ...offered.filter((option) => !ids.has(option.id)),
    ];
  };

  const list = (kind: ListedKind, options: readonly SourceOption[], label: string) => {
    const chosenIds = value?.kind === kind ? value.items.map((item) => item.id) : [];
    return (
      <CheckboxGroup
        aria-label={label}
        size="sm"
        className="eulen-source-picker-list"
        value={chosenIds}
        onValueChange={(ids) => {
          const added = options.find(
            (option) => ids.includes(option.id) && !chosenIds.includes(option.id),
          );
          const removed = options.find(
            (option) => !ids.includes(option.id) && chosenIds.includes(option.id),
          );
          if (added !== undefined) onValueChange(toggled(value, kind, added, true));
          else if (removed !== undefined) onValueChange(toggled(value, kind, removed, false));
        }}
      >
        {options.map((option) => (
          <Checkbox
            key={option.id}
            value={option.id}
            label={<bdi>{option.label}</bdi>}
            description={option.description}
            disabled={fullIn(kind) && !chosenIds.includes(option.id)}
          />
        ))}
      </CheckboxGroup>
    );
  };

  // The chosen course first, then the others offered: choosing one replaces it (a turn has one course).
  const chosenCourse = value?.kind === "course" ? (value.items[0] ?? null) : null;
  const offered = courses?.results ?? [];
  const courseRows =
    chosenCourse === null
      ? offered
      : [chosenCourse, ...offered.filter((option) => option.id !== chosenCourse.id)];

  const fileRows = rows("attachment", files);
  const libraryRows = rows("library_item", library.results);
  const documentRows = rows("document", documents.results);
  const searching = library.query.trim() !== "";

  return (
    <Popover
      onOpenChange={(open) => {
        // Each opening starts on what is chosen, as the first did.
        if (open) setTab(value?.kind ?? firstKind);
        onOpenChange?.(open);
      }}
    >
      <Tooltip label={text} disabled={!compact}>
        <PopoverTrigger render={trigger} />
      </Tooltip>
      {chosen === null ? null : (
        <span id={chosenId} hidden>
          {chosen}
        </span>
      )}
      <PopoverContent
        side="top"
        width="24rem"
        className="eulen-source-picker"
        title={intl.formatMessage({ id: "composer.scope" })}
        description={intl.formatMessage({ id: "sourcePicker.description" })}
      >
        <Tabs
          size="sm"
          value={shown}
          onValueChange={(next) => {
            const kind = kinds.find((each) => each === next);
            if (kind !== undefined) setTab(kind);
          }}
          className="eulen-source-picker-tabs"
        >
          <TabsList aria-label={intl.formatMessage({ id: "sourcePicker.kinds" })}>
            {kinds.map((kind) => (
              <TabsTab key={kind} value={kind} icon={ICONS[kind]}>
                {intl.formatMessage({ id: KIND_WORDS[kind] })}
              </TabsTab>
            ))}
          </TabsList>
          {replaces === null ? null : (
            <output className="eulen-source-picker-note">{replaces}</output>
          )}
          <TabsPanel value="attachment" className="eulen-source-picker-panel">
            {fileRows.length === 0 ? (
              <p className="eulen-source-picker-empty">
                {intl.formatMessage({ id: "sourcePicker.files.empty" })}
              </p>
            ) : (
              list("attachment", fileRows, intl.formatMessage({ id: "sourcePicker.files" }))
            )}
          </TabsPanel>
          <TabsPanel value="library_item" className="eulen-source-picker-panel">
            <SearchField
              size="sm"
              aria-label={intl.formatMessage({ id: "sourcePicker.search" })}
              placeholder={intl.formatMessage({ id: "sourcePicker.search" })}
              value={library.query}
              onValueChange={(query) => library.onQueryChange(query)}
            />
            <div className="eulen-source-picker-results" aria-busy={library.pending || undefined}>
              {libraryRows.length > 0
                ? list(
                    "library_item",
                    libraryRows,
                    intl.formatMessage({ id: "sourcePicker.library" }),
                  )
                : null}
              {library.failed ? (
                <div className="eulen-source-picker-failure" role="alert">
                  <p>{intl.formatMessage({ id: "sourcePicker.library.failed" })}</p>
                  <Button variant="outline" size="sm" onClick={library.onRetry}>
                    {intl.formatMessage({ id: "sourcePicker.retry" })}
                  </Button>
                </div>
              ) : library.pending ? (
                <p className="eulen-source-picker-empty">
                  <span className="eulen-source-picker-spinner">
                    <Spinner />
                  </span>
                  <span>{intl.formatMessage({ id: "library.scope.searching" })}</span>
                </p>
              ) : libraryRows.length === 0 ? (
                <p className="eulen-source-picker-empty">
                  {intl.formatMessage({
                    id: library.waiting
                      ? "sourcePicker.library.waiting"
                      : searching
                        ? "sourcePicker.library.none"
                        : "sourcePicker.library.empty",
                  })}
                </p>
              ) : null}
            </div>
          </TabsPanel>
          <TabsPanel value="document" className="eulen-source-picker-panel">
            <div className="eulen-source-picker-results" aria-busy={documents.pending || undefined}>
              {documentRows.length > 0
                ? list(
                    "document",
                    documentRows,
                    intl.formatMessage({ id: "sourcePicker.documents" }),
                  )
                : null}
              {documents.failed ? (
                <div className="eulen-source-picker-failure" role="alert">
                  <p>{intl.formatMessage({ id: "sourcePicker.documents.failed" })}</p>
                  <Button variant="outline" size="sm" onClick={documents.onRetry}>
                    {intl.formatMessage({ id: "sourcePicker.retry" })}
                  </Button>
                </div>
              ) : documents.pending ? (
                <p className="eulen-source-picker-empty">
                  <span className="eulen-source-picker-spinner">
                    <Spinner />
                  </span>
                  <span>{intl.formatMessage({ id: "sourcePicker.documents.loading" })}</span>
                </p>
              ) : documentRows.length === 0 ? (
                <p className="eulen-source-picker-empty">
                  {intl.formatMessage({ id: "sourcePicker.documents.empty" })}
                </p>
              ) : documents.onMore === null ? null : (
                <Button variant="ghost" size="sm" onClick={documents.onMore}>
                  {intl.formatMessage({ id: "sourcePicker.documents.more" })}
                </Button>
              )}
            </div>
          </TabsPanel>
          {courses === null ? null : (
            <TabsPanel value="course" className="eulen-source-picker-panel">
              <SearchField
                size="sm"
                aria-label={intl.formatMessage({ id: "sourcePicker.courses.search" })}
                placeholder={intl.formatMessage({ id: "sourcePicker.courses.search" })}
                value={courses.query}
                onValueChange={(query) => courses.onQueryChange(query)}
              />
              <div className="eulen-source-picker-results" aria-busy={courses.pending || undefined}>
                {courseRows.length > 0 ? (
                  <RadioGroup
                    aria-label={intl.formatMessage({ id: "sourcePicker.courses" })}
                    size="sm"
                    className="eulen-source-picker-list"
                    value={chosenCourse?.id ?? null}
                    onValueChange={(id) => {
                      const option = courseRows.find((each) => each.id === id);
                      if (option !== undefined) onValueChange({ kind: "course", items: [option] });
                    }}
                  >
                    {courseRows.map((option) => (
                      <Radio
                        key={option.id}
                        value={option.id}
                        label={<bdi>{option.label}</bdi>}
                        description={option.description}
                      />
                    ))}
                  </RadioGroup>
                ) : null}
                {courses.failed ? (
                  <div className="eulen-source-picker-failure" role="alert">
                    <p>{intl.formatMessage({ id: "sourcePicker.courses.failed" })}</p>
                    <Button variant="outline" size="sm" onClick={courses.onRetry}>
                      {intl.formatMessage({ id: "sourcePicker.retry" })}
                    </Button>
                  </div>
                ) : courses.pending && courseRows.length === 0 ? (
                  <p className="eulen-source-picker-empty">
                    <span className="eulen-source-picker-spinner">
                      <Spinner />
                    </span>
                    <span>{intl.formatMessage({ id: "sourcePicker.courses.loading" })}</span>
                  </p>
                ) : courseRows.length === 0 ? (
                  <p className="eulen-source-picker-empty">
                    {intl.formatMessage({
                      id:
                        courses.query.trim() !== ""
                          ? "sourcePicker.courses.none"
                          : "sourcePicker.courses.empty",
                    })}
                  </p>
                ) : null}
              </div>
            </TabsPanel>
          )}
          {course === null ? null : (
            <TabsPanel value="course_context" className="eulen-source-picker-panel">
              <Checkbox
                size="sm"
                label={intl.formatMessage({ id: "sourcePicker.course.choice" })}
                description={<bdi>{course}</bdi>}
                checked={value?.kind === "course_context"}
                onCheckedChange={(on) =>
                  onValueChange(on ? { kind: "course_context", items: [] } : null)
                }
              />
            </TabsPanel>
          )}
        </Tabs>
        {fullIn(shown) ? (
          <output className="eulen-source-picker-note">
            {intl.formatMessage({ id: "sourcePicker.full" }, { max })}
          </output>
        ) : null}
        <div className="eulen-source-picker-actions">
          {value === null ? null : (
            <Button variant="ghost" size="sm" onClick={() => onValueChange(null)}>
              {intl.formatMessage({ id: "sourcePicker.clear" })}
            </Button>
          )}
          <PopoverClose>{intl.formatMessage({ id: "sourcePicker.done" })}</PopoverClose>
        </div>
      </PopoverContent>
    </Popover>
  );
}
