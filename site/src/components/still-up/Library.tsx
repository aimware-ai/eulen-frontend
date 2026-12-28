import { ArrowLeft, BookOpen, Quote } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { type IntlShape, IntlProvider, useIntl } from "react-intl";
import { fileKind, formatFileSize, splitName } from "../../../../src/components/attachment/file";
import { FileTypeIcon } from "../../../../src/components/attachment/FileTypeIcon";
import { Button, ButtonLink } from "../../../../src/components/button";
import { Chip, ChipGroup } from "../../../../src/components/chip";
import { SearchField } from "../../../../src/components/search-field";
import { StateMessage } from "../../../../src/components/state-message";
import "../../../../src/features/courses/courses.css";
import { KIND_FILTERS, type KindFilter } from "../../../../src/features/library/kinds";
import "../../../../src/features/library/library.css";
import { LOCALES } from "../../../../src/lib/i18n/locales";
import type { SiteLocale } from "../../locales";
import { Headline } from "./Headline";
import { useEyes } from "./use-eyes";
import { usePlay } from "./play";
import { useSmall } from "./small";
import type { LibraryLabel, ShelfCourse, ShelfItem, StillUpWords } from "./words";

/** How long the eyes go over the list, each letter takes, what was found holds, and the course is read. */
const LOOK_MS = 1_500;
const LETTER_MS = 130;
const FOUND_MS = 2_000;
const CLEAR_MS = 1_300;
const COURSE_MS = 1_900;

function useT() {
  const intl = useIntl();
  return (id: LibraryLabel, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
}

/** What an item says of itself in one line, as the app's `detailParts` does; its date is left out. */
function detailsOf(item: ShelfItem, intl: IntlShape): string {
  const say = (id: LibraryLabel, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
  if (item.kind === "passage")
    return [say("library.kindLine.passage"), say("library.page", { page: String(item.page) })].join(
      " · ",
    );
  if (item.kind === "reference") {
    const authors = intl.formatList(item.authors);
    return [
      say("library.kindLine.reference"),
      say("library.authorsYear", { authors, year: item.year }),
    ].join(" · ");
  }
  return [
    say("library.kindLine.upload"),
    splitName(item.title).extension.slice(1).toUpperCase(),
    "pages" in item
      ? say("library.pages", { count: item.pages })
      : formatFileSize(item.bytes, intl),
  ].join(" · ");
}

/** A recording is known by its type, everything else by its name, as in the app. */
const kindOf = (item: ShelfItem) => fileKind("mime" in item ? item.mime : "", item.title);

const isOf = (item: ShelfItem, kind: KindFilter): boolean => {
  if (kind === "passages") return item.kind === "passage";
  if (kind === "references") return item.kind === "reference";
  return item.kind === "upload" && (kind === "files" || kindOf(item) === "audio");
};

/** Whether the words are in its title or a tag, as the backend looks for them (`workspace/library.py`). */
const says = (item: ShelfItem, query: string): boolean =>
  [item.title, ...item.tags].some((text) =>
    text.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  );

/** One item, in the app's Library row. One that is filtered out folds away. */
function Row({ item, out = false }: { item: ShelfItem; out?: boolean }) {
  const intl = useIntl();
  return (
    <li
      className="up-library-fold"
      data-out={out ? "" : undefined}
      data-extra={item.extra === true ? "" : undefined}
    >
      <div className="up-library-item">
        <div className="eulen-library-row">
          <span className="eulen-library-row-lead">
            <span className="eulen-library-row-icon" aria-hidden="true">
              {item.kind === "passage" ? (
                <Quote strokeWidth={2} />
              ) : item.kind === "reference" ? (
                <BookOpen strokeWidth={2} />
              ) : (
                <FileTypeIcon kind={kindOf(item)} strokeWidth={2} />
              )}
            </span>
          </span>
          <div className="up-library-text">
            <p className="eulen-library-row-title" dir="auto">
              {item.title}
            </p>
            <p className="eulen-library-row-details">
              <span dir="auto">{detailsOf(item, intl)}</span>
              {item.tags.map((tag) => (
                <span key={tag} className="eulen-library-tag" dir="auto">
                  {tag}
                </span>
              ))}
            </p>
          </div>
        </div>
      </div>
    </li>
  );
}

/** The app's Library: its search and its kinds, over everything the student has. */
function Shelf({
  items,
  query,
  onQuery,
}: {
  items: readonly ShelfItem[];
  query: string;
  onQuery: (query: string) => void;
}) {
  const t = useT();
  const [kind, setKind] = useState<KindFilter | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const found = items.filter((item) => (kind === null || isOf(item, kind)) && says(item, query));
  return (
    <div ref={panel} className="up-library-panel up-library-shelf">
      <h3 className="eulen-courses-title">{t("library.title")}</h3>
      <SearchField
        aria-label={t("library.search.label")}
        placeholder={t("library.search.label")}
        value={query}
        maxLength={200}
        onValueChange={onQuery}
      />
      <ChipGroup aria-label={t("library.kind.label")}>
        <Chip selected={kind === null} onClick={() => setKind(null)}>
          {t("library.kind.all")}
        </Chip>
        {KIND_FILTERS.map((each) => (
          <Chip
            key={each}
            selected={kind === each}
            onClick={() => setKind(kind === each ? null : each)}
          >
            {t(`library.kind.${each}`)}
          </Chip>
        ))}
      </ChipGroup>
      <output className="up-said">
        {query !== "" || kind !== null ? t("library.search.count", { count: found.length }) : null}
      </output>
      {found.length === 0 ? (
        <StateMessage
          tone="empty"
          title={t("library.none.title")}
          description={t("library.none.body")}
          headingLevel={3}
          action={
            <Button
              variant="outline"
              onClick={() => {
                onQuery("");
                setKind(null);
                // The button goes with the empty list: the search is what comes next.
                panel.current?.querySelector("input")?.focus();
              }}
            >
              {t("library.none.clear")}
            </Button>
          }
        />
      ) : (
        <ul className="up-library-items" aria-label={t("library.list.label")}>
          {items.map((item) => (
            <Row key={item.title} item={item} out={!found.includes(item)} />
          ))}
        </ul>
      )}
    </div>
  );
}

/** What a course says to do next, and the app's own words for doing it. */
const NEXT = {
  exam: { says: "courses.next.exam", action: "courses.dates.cards.review" },
  due: { says: "courses.cards.due", action: "courses.cards.review" },
  fresh: { says: "courses.cards.fresh", action: "courses.cards.start" },
} as const satisfies Record<ShelfCourse["next"]["kind"], Record<string, LibraryLabel>>;

/** One course's page: what to do next, then the student's own things for it. */
function CoursePage({
  course,
  items,
  onBack,
}: {
  course: ShelfCourse;
  items: readonly ShelfItem[];
  onBack: () => void;
}) {
  const id = useId();
  const t = useT();
  const { kind, count } = course.next;
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="up-library-back"
        leadingIcon={<ArrowLeft strokeWidth={2} className="eulen-icon-directional" />}
        onClick={onBack}
      >
        {t("courses.course.back")}
      </Button>
      <div className="eulen-courses-heading-group">
        <h3 className="eulen-courses-title" tabIndex={-1} data-lands="">
          {course.name}
        </h3>
        <p className="eulen-courses-row-details">{course.code}</p>
      </div>
      <div className="eulen-course-next">
        <p className="eulen-course-next-words">
          <span className="eulen-courses-label">{t("courses.next.title")}</span>
          <span className="eulen-courses-row-title">
            {t(NEXT[kind].says, kind === "exam" ? { days: count } : { count })}
          </span>
        </p>
        {/* The cards are the next scene's. */}
        <ButtonLink href="#quiz" variant="outline" size="sm">
          {t(NEXT[kind].action)}
        </ButtonLink>
      </div>
      <section className="eulen-courses-section" aria-labelledby={`${id}-materials`}>
        <h4 className="eulen-courses-heading" id={`${id}-materials`}>
          {t("courses.materials.title")}
        </h4>
        <ul>
          {items.map((item) => (
            <Row key={item.title} item={item} />
          ))}
        </ul>
      </section>
    </>
  );
}

/** The app's Courses: those being worked in, each opening its own page in place. */
function Courses({
  words,
  items,
  open,
  onOpen,
}: {
  words: StillUpWords["library"];
  items: readonly ShelfItem[];
  open: number | null;
  onOpen: (course: number | null) => void;
}) {
  const t = useT();
  const panel = useRef<HTMLDivElement>(null);
  /** Where the visitor's press leads, for the keyboard and a screen reader: a course's name, or its row. */
  const [lands, setLands] = useState<string | null>(null);

  useEffect(() => {
    if (lands !== null) panel.current?.querySelector<HTMLElement>(lands)?.focus();
  }, [lands]);

  return (
    <div ref={panel} className="up-library-panel up-library-course">
      {/* Each view comes in as it is opened. */}
      <div key={open} className="up-library-view">
        {open === null ? (
          <>
            <h3 className="eulen-courses-title">{t("courses.title")}</h3>
            <section className="eulen-courses-section">
              <h4 className="eulen-courses-heading">{t("courses.active.title")}</h4>
              <ul className="eulen-courses-list">
                {words.courses.map((course, index) => (
                  <li key={course.name} className="eulen-courses-row">
                    <button
                      type="button"
                      className="eulen-courses-row-link up-library-open"
                      data-course={index}
                      onClick={() => {
                        onOpen(index);
                        setLands("[data-lands]");
                      }}
                    >
                      <span className="eulen-courses-row-title">{course.name}</span>
                      <span className="eulen-courses-row-details">{course.code}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          </>
        ) : (
          <CoursePage
            course={words.courses[open]!}
            items={items.filter((item) => item.course === open)}
            onBack={() => {
              onOpen(null);
              setLands(`[data-course="${open}"]`);
            }}
          />
        )}
      </div>
    </div>
  );
}

/**
 * The app's Library, and a course from it beside it. Eulen finds two files by one word, then opens the course
 * they are for; after, both are the visitor's to search, filter and open.
 */
export function Library({ locale, words }: { locale: SiteLocale; words: StillUpWords["library"] }) {
  const id = useId();
  const eyes = useEyes();
  const small = useSmall();
  const stage = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<number | null>(0);
  const letters = words.search.length;
  const found = letters + 1;
  const cleared = found + 1;
  const now = usePlay({
    stage,
    eyes,
    locale,
    lengths: [
      LOOK_MS,
      ...Array.from({ length: letters }, () => LETTER_MS),
      FOUND_MS,
      CLEAR_MS,
      COURSE_MS,
    ],
    reads: (step) => {
      if (step === 0) return stage.current?.querySelector(".up-library-items");
      if (step < found) return stage.current?.querySelector(".eulen-input");
      if (step === found)
        return stage.current?.querySelector(".up-library-fold:not([data-out]) .up-library-text");
      return stage.current?.querySelector(".up-library-view");
    },
  });
  const running = now < letters + 4;
  const items = small ? words.items.filter(({ extra }) => extra !== true) : words.items;

  return (
    <section className="up-library" aria-labelledby={`${id}-title`}>
      <Headline id={`${id}-title`} text={words.headline} locale={locale} eyes={eyes} />
      <div className="up-library-words">
        <p className="up-lead">{words.lead}</p>
        <p className="up-small">{words.plan}</p>
      </div>
      <IntlProvider
        locale={LOCALES[locale].intlLocale}
        defaultLocale="en"
        messages={{ ...words.app }}
      >
        {/* Nothing in it is to be pressed or read out while Eulen uses it: it is the visitor's a moment later. */}
        <div ref={stage} className="up-library-stage" inert={running} data-asking="wide">
          <Shelf
            items={items}
            query={running ? (now > found ? "" : words.search.slice(0, now)) : query}
            onQuery={setQuery}
          />
          <Courses
            words={words}
            items={items}
            open={running && now <= cleared ? null : open}
            onOpen={setOpen}
          />
        </div>
      </IntlProvider>
    </section>
  );
}
