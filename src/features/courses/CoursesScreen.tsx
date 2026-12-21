import { Link } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useId, useState } from "react";
import { useIntl } from "react-intl";
import { Badge } from "../../components/badge";
import { Button, ButtonLink } from "../../components/button";
import { Input } from "../../components/input";
import { Placeholder } from "../../components/placeholder";
import { StateMessage } from "../../components/state-message";
import { ApiError } from "../../lib/api";
import { useRouterAnchor } from "../chat/anchor";
import { useMe } from "../preferences/usePreferences";
import { type Course, languageOf, nameIn, type PlannedCourse } from "./api";
import { CoursesI18n } from "./CoursesI18n";
import type { MessageId } from "./messages";
import { useCourseSearch, useMyCourses, useSettledQuery } from "./queries";
import "./courses.css";

function useT() {
  const intl = useIntl();
  return (id: MessageId, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
}

/** One course as a row: its name as the link, then its code, its university where asked, and whether it is still offered. */
export function CourseRow({ course, showUniversity }: { course: Course; showUniversity: boolean }) {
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
        {details.length > 0 || course.withdrawn ? (
          <span className="eulen-courses-row-details">
            {details.length > 0 ? <span dir="auto">{details.join(" · ")}</span> : null}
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

/** The plan's courses in the plan's order, grouped by year and semester; unplaced ones last. */
function terms(planned: readonly PlannedCourse[]) {
  const groups: { year: number | null; semester: number | null; courses: Course[] }[] = [];
  for (const entry of planned) {
    const last = groups.at(-1);
    if (last !== undefined && last.year === entry.year && last.semester === entry.semester) {
      last.courses.push(entry.course);
    } else {
      groups.push({ year: entry.year, semester: entry.semester, courses: [entry.course] });
    }
  }
  return groups;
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
    return (
      <StateMessage
        tone="empty"
        title={t("courses.mine.unpicked.title")}
        description={t("courses.mine.unpicked.body")}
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
          major: me.major.name,
          university: university === undefined ? me.university.name : nameIn(locale, university),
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
        terms(planned).map((group) => {
          const heading =
            group.year === null
              ? t("courses.term.other")
              : group.semester === null
                ? t("courses.year", { year: group.year })
                : t("courses.term", { year: group.year, semester: group.semester });
          return (
            <section
              key={`${group.year ?? "-"}:${group.semester ?? "-"}:${group.courses[0]?.id ?? ""}`}
              className="eulen-courses-term"
              aria-label={heading}
            >
              <h3 className="eulen-courses-label">{heading}</h3>
              <ul className="eulen-courses-list">
                {group.courses.map((course) => (
                  <CourseRow key={course.id} course={course} showUniversity={false} />
                ))}
              </ul>
            </section>
          );
        })
      )}
    </>
  );
}

function FindCourse() {
  const t = useT();
  const hintId = useId();
  const [typed, setTyped] = useState("");
  const query = useSettledQuery(typed);
  const found = useCourseSearch(query);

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
          {t("courses.search.none", { query })}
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
            <CourseRow key={course.id} course={course} showUniversity />
          ))}
        </ul>
      );
    }
  }

  return (
    <section className="eulen-courses-section" aria-labelledby="eulen-courses-find">
      <h2 className="eulen-courses-heading" id="eulen-courses-find">
        {t("courses.search.title")}
      </h2>
      <Input
        type="search"
        aria-label={t("courses.search.label")}
        aria-describedby={hintId}
        placeholder={t("courses.search.label")}
        leadingIcon={<Search strokeWidth={2} />}
        value={typed}
        maxLength={200}
        onValueChange={setTyped}
        dir="auto"
      />
      <p id={hintId} className="eulen-courses-hint">
        {t("courses.search.hint")}
      </p>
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

/** `/courses` (46-courses.md §4.2): the student's own plan by year and semester, and any course by search. */
export function CoursesScreen() {
  return (
    <CoursesI18n>
      <CoursesPage />
    </CoursesI18n>
  );
}

function CoursesPage() {
  const t = useT();
  return (
    <div className="eulen-settings-page eulen-courses-page">
      <div className="eulen-courses-column">
        <section className="eulen-courses-section" aria-labelledby="eulen-courses-mine">
          <h2 className="eulen-courses-heading" id="eulen-courses-mine">
            {t("courses.mine.title")}
          </h2>
          <MyCourses />
        </section>
        <FindCourse />
      </div>
    </div>
  );
}
