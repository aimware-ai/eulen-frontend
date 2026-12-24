import { Link, Navigate } from "@tanstack/react-router";
import { useId, useState } from "react";
import { useIntl } from "react-intl";
import { Badge } from "../../components/badge";
import { Button, ButtonLink } from "../../components/button";
import { Checkbox } from "../../components/checkbox";
import { Disclosure } from "../../components/disclosure";
import { Placeholder } from "../../components/placeholder";
import { SearchField } from "../../components/search-field";
import { StateMessage } from "../../components/state-message";
import { ApiError } from "../../lib/api";
import { isolate } from "../../lib/i18n/isolate";
import { useRouterAnchor } from "../chat/anchor";
import { ExamDates } from "../exams/ExamDates";
import type { Me } from "../preferences";
import { usesCourses } from "../preferences/profile";
import { useMe } from "../preferences/usePreferences";
import { type Course, languageOf, nameIn, type PlannedCourse } from "./api";
import { CoursesI18n } from "./CoursesI18n";
import type { MessageId } from "./messages";
import { useActiveCourses, useCourseSearch, useMyCourses, useSettledQuery } from "./queries";
import "./courses.css";

function useT() {
  const intl = useIntl();
  return (id: MessageId, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
}

/**
 * One course as a row: its name as the link, then its code, its university where asked, and whether it is
 * a choice in the plan or no longer offered.
 */
function CourseRow({
  course,
  showUniversity,
  elective = false,
}: {
  course: Course;
  showUniversity: boolean;
  elective?: boolean;
}) {
  const t = useT();
  const intl = useIntl();
  const locale = languageOf(intl);
  const details = [course.code, showUniversity ? nameIn(locale, course.university) : null].filter(
    (part): part is string => part !== null,
  );
  return (
    <li className="eulen-courses-row">
      <Link
        to="/courses/$courseId"
        params={{ courseId: course.id }}
        className="eulen-courses-row-link"
      >
        <span className="eulen-courses-row-title" dir="auto">
          {nameIn(locale, course)}
        </span>
        {details.length > 0 || course.withdrawn || elective ? (
          <span className="eulen-courses-row-details">
            {details.length > 0 ? <span dir="auto">{details.join(" · ")}</span> : null}
            {elective ? (
              <Badge variant="neutral" size="sm">
                {t("courses.elective")}
              </Badge>
            ) : null}
            {course.withdrawn ? (
              <Badge variant="neutral" size="sm">
                {t("courses.withdrawn")}
              </Badge>
            ) : null}
          </span>
        ) : null}
      </Link>
    </li>
  );
}

/** A list of the plan's courses under one label, or none where its heading already says it. */
interface Term {
  semester: number | null;
  entries: PlannedCourse[];
}

/** One part of the plan that opens and closes: a year of it, or the courses it gives no year. */
interface Part {
  id: string;
  year: number | null;
  /** For courses without a year: whether the plan asks for them, offers them, or does not say. */
  kind: "year" | "required" | "electives" | "other";
  terms: Term[];
}

/**
 * The plan in its own order: its years, then the courses it places in none, which many universities
 * publish only as required or elective.
 */
function partsOf(planned: readonly PlannedCourse[]): Part[] {
  const parts = new Map<string, Part>();
  for (const entry of planned) {
    const kind =
      entry.year !== null
        ? "year"
        : entry.elective === null
          ? "other"
          : entry.elective
            ? "electives"
            : "required";
    const id = kind === "year" ? `year-${entry.year ?? ""}` : kind;
    const part = parts.get(id) ?? { id, year: entry.year, kind, terms: [] };
    parts.set(id, part);
    const semester = kind === "year" ? entry.semester : null;
    const term = part.terms.find((each) => each.semester === semester);
    if (term === undefined) part.terms.push({ semester, entries: [entry] });
    else term.entries.push(entry);
  }
  const order = ["year", "required", "electives", "other"];
  return [...parts.values()].toSorted(
    (one, other) =>
      order.indexOf(one.kind) - order.indexOf(other.kind) || (one.year ?? 0) - (other.year ?? 0),
  );
}

/** The plan, opened at the student's own year; the rest is one press away. */
function Plan({ planned, year }: { planned: readonly PlannedCourse[]; year: number | null }) {
  const t = useT();
  const parts = partsOf(planned);
  // A plan that places nothing in this year opens at its first part, so the page never opens empty.
  const opened = parts.find((part) => part.kind === "year" && part.year === year) ?? parts[0];
  const labelOf = (part: Part) => {
    if (part.kind === "year") {
      const at = { year: part.year ?? 0 };
      return part.year === year ? t("courses.year.yours", at) : t("courses.year", at);
    }
    return t(
      part.kind === "required"
        ? "courses.term.required"
        : part.kind === "electives"
          ? "courses.term.electives"
          : "courses.term.other",
    );
  };
  return parts.map((part) => (
    <Disclosure key={part.id} label={labelOf(part)} defaultOpen={part === opened}>
      <div className="eulen-courses-plan-part">
        {part.terms.map((term) => (
          <section key={term.semester ?? "-"} className="eulen-courses-term">
            {term.semester === null ? null : (
              <h3 className="eulen-courses-label">
                {t("courses.semester", { semester: term.semester })}
              </h3>
            )}
            <ul className="eulen-courses-list">
              {term.entries.map(({ course, elective }) => (
                <CourseRow
                  key={course.id}
                  course={course}
                  showUniversity={false}
                  elective={elective === true && part.kind === "year"}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Disclosure>
  ));
}

function MyCourses() {
  const t = useT();
  const intl = useIntl();
  const locale = languageOf(intl);
  const renderLink = useRouterAnchor();
  const me = useMe().data;
  const mine = useMyCourses();

  if (me === undefined) return <Placeholder variant="rows" count={5} />;
  // Before the loading check: without both, the plan is never read, so it never stops pending.
  if (me.university === null || me.major === null) {
    // A university the catalogue does not hold has no plan to pick: search is what there is (§32.24).
    const words = me.university_unlisted ? "unlisted" : "unpicked";
    return (
      <StateMessage
        tone="empty"
        title={t(`courses.mine.${words}.title`)}
        description={t(`courses.mine.${words}.body`)}
        headingLevel={3}
        action={
          <ButtonLink href="/settings#profile" render={renderLink} variant="outline">
            {t("courses.mine.unpicked.action")}
          </ButtonLink>
        }
      />
    );
  }
  if (mine.isPending) return <Placeholder variant="rows" count={5} />;
  if (mine.isError && mine.data === undefined) {
    return (
      <StateMessage
        tone="failure"
        title={t("courses.mine.failed")}
        reference={mine.error instanceof ApiError ? mine.error.correlationId : null}
        headingLevel={3}
        action={
          <Button variant="outline" onClick={() => void mine.refetch()}>
            {t("courses.tryAgain")}
          </Button>
        }
      />
    );
  }
  const planned = mine.data ?? [];
  // The plan's own university: every course of a programme is that university's.
  const university = planned[0]?.course.university;
  return (
    <>
      <p className="eulen-courses-said" dir="auto">
        {t("courses.mine.from", {
          major: isolate(me.major.name),
          university: isolate(
            university === undefined ? me.university.name : nameIn(locale, university),
          ),
        })}
      </p>
      {planned.length === 0 ? (
        <StateMessage
          tone="empty"
          title={t("courses.mine.empty.title")}
          description={t("courses.mine.empty.body")}
          headingLevel={3}
        />
      ) : (
        <Plan planned={planned} year={me.academic_year} />
      )}
    </>
  );
}

/**
 * The courses the person has worked on lately, before the whole plan: read from what they did, so there
 * is nothing to set up. Nothing at all until there is one.
 */
function ActiveCourses() {
  const t = useT();
  const intl = useIntl();
  const locale = languageOf(intl);
  const active = useActiveCourses().data ?? [];
  if (active.length === 0) return null;
  return (
    <section className="eulen-courses-section" aria-labelledby="eulen-courses-active">
      <h2 className="eulen-courses-heading" id="eulen-courses-active">
        {t("courses.active.title")}
      </h2>
      <ul className="eulen-courses-list">
        {active.map(({ course, last_activity_at: at }) => (
          <li key={course.id} className="eulen-courses-row">
            <Link
              to="/courses/$courseId"
              params={{ courseId: course.id }}
              className="eulen-courses-row-link"
            >
              <span className="eulen-courses-row-title" dir="auto">
                {nameIn(locale, course)}
              </span>
              <span className="eulen-courses-row-details">
                {course.code === null ? null : <span dir="auto">{course.code}</span>}
                <span>
                  {t("courses.active.last", {
                    when: intl.formatDate(at, { dateStyle: "medium" }),
                  })}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Finding a course by its name or code: any university's for a student, whose own courses are above, and
 * the lecturer's own university's for one who teaches there, with the others one tick away.
 */
function FindCourse({ teaching }: { teaching: NonNullable<Me["university"]> | null }) {
  const t = useT();
  const hintId = useId();
  const [typed, setTyped] = useState("");
  const [everywhere, setEverywhere] = useState(false);
  const query = useSettledQuery(typed);
  const own = teaching !== null && !everywhere;
  const found = useCourseSearch(query, own ? teaching.id : null);

  let body = null;
  if (query !== "") {
    if (found.isError && found.data === undefined) {
      body = (
        <div className="eulen-courses-failure" role="alert">
          <span>{t("courses.search.failed")}</span>
          <Button variant="outline" size="sm" onClick={() => void found.refetch()}>
            {t("courses.tryAgain")}
          </Button>
        </div>
      );
    } else if (found.data === undefined) {
      body = <Placeholder variant="rows" count={3} />;
    } else if (found.data.length === 0) {
      body = (
        <p className="eulen-courses-said" dir="auto">
          {t("courses.search.none", { query: isolate(query) })}
        </p>
      );
    } else {
      body = (
        <ul
          className="eulen-courses-list"
          aria-label={t("courses.search.title")}
          aria-busy={found.isFetching || undefined}
        >
          {found.data.map((course) => (
            <CourseRow key={course.id} course={course} showUniversity={!own} />
          ))}
        </ul>
      );
    }
  }

  return (
    <section className="eulen-courses-section" aria-labelledby="eulen-courses-find">
      <h2 className="eulen-courses-heading" id="eulen-courses-find">
        {t(teaching === null ? "courses.search.title" : "courses.teach.title")}
      </h2>
      <SearchField
        aria-label={t("courses.search.label")}
        aria-describedby={hintId}
        placeholder={t("courses.search.label")}
        value={typed}
        maxLength={200}
        onValueChange={setTyped}
      />
      <p id={hintId} className="eulen-courses-hint">
        {teaching === null
          ? t("courses.search.hint")
          : t("courses.teach.from", { university: isolate(teaching.name) })}
      </p>
      {teaching === null ? null : (
        <Checkbox
          size="sm"
          label={t("courses.teach.everywhere")}
          checked={everywhere}
          onCheckedChange={(on) => setEverywhere(on)}
        />
      )}
      {/* Always there, so each settled answer is heard. */}
      <output className="eulen-visually-hidden">
        {query !== "" && found.data !== undefined && !found.isFetching
          ? t("courses.search.count", { count: found.data.length })
          : null}
      </output>
      {body}
    </section>
  );
}

/**
 * `/courses` (46-courses.md §4.2): the courses being worked in, then a student's own plan, opened at their year, and any course by search;
 * a lecturer's search of the university they teach at. A researcher has none, and is taken home.
 */
export function CoursesScreen() {
  return (
    <CoursesI18n>
      <CoursesPage />
    </CoursesI18n>
  );
}

function CoursesPage() {
  const t = useT();
  const me = useMe().data;
  if (me !== undefined && !usesCourses(me)) return <Navigate to="/" replace />;
  return (
    <div className="eulen-settings-page eulen-courses-page">
      <div className="eulen-courses-column">
        <ActiveCourses />
        {me?.role === "lecturer" ? (
          <>
            <FindCourse teaching={me.university} />
            <ExamDates courseId={null} />
          </>
        ) : (
          <>
            <section className="eulen-courses-section" aria-labelledby="eulen-courses-mine">
              <h2 className="eulen-courses-heading" id="eulen-courses-mine">
                {t("courses.mine.title")}
              </h2>
              <MyCourses />
            </section>
            <ExamDates courseId={null} />
            <FindCourse teaching={null} />
          </>
        )}
      </div>
    </div>
  );
}
