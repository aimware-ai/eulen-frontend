import { useIntl } from "react-intl";
import { Select } from "../../components/select";
import { usesCourses } from "../preferences/profile";
import { useMe } from "../preferences/usePreferences";
import { courseLabel, type CourseRef, languageOf } from "./api";
import { useActiveCourses, useCourse, useMyCourses } from "./queries";

/**
 * Narrows a list to one course (46-courses.md §4.3.1): the courses the person is working in, then their
 * study plan, and the one the address names where it is neither. Nothing for anyone Courses are not for,
 * or with no course to choose.
 */
export function CourseFilter({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (course: string | null) => void;
}) {
  const intl = useIntl();
  const locale = languageOf(intl);
  const allowed = usesCourses(useMe().data);
  const active = useActiveCourses().data;
  const plan = useMyCourses().data;
  const chosen = useCourse(value).data;
  if (!allowed) return null;
  const courses = new Map<string, CourseRef>();
  for (const { course } of active ?? []) courses.set(course.id, course);
  for (const { course } of plan ?? []) if (!courses.has(course.id)) courses.set(course.id, course);
  if (chosen !== undefined && !courses.has(chosen.id)) courses.set(chosen.id, chosen);
  if (courses.size === 0 && value === null) return null;
  return (
    <Select
      aria-label={intl.formatMessage({ id: "filing.filter.label" })}
      size="sm"
      options={[
        { value: "", label: intl.formatMessage({ id: "filing.filter.all" }) },
        ...[...courses.values()].map((course) => ({
          value: course.id,
          label: courseLabel(locale, course),
        })),
        // Named by the address and not read yet, or not there any more: still a choice to take back.
        ...(value === null || courses.has(value)
          ? []
          : [{ value, label: intl.formatMessage({ id: "filing.filter.unnamed" }) }]),
      ]}
      value={value ?? ""}
      onValueChange={(next) => onChange(next === "" || next === null ? null : next)}
    />
  );
}
