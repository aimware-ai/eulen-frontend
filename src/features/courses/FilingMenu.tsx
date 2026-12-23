import { FolderInput, FolderOutput } from "lucide-react";
import { type RefObject, useState } from "react";
import { useIntl } from "react-intl";
import {
  DropdownContent,
  DropdownItem,
  DropdownSub,
  DropdownSubTrigger,
} from "../../components/dropdown";
import { useMe } from "../preferences/usePreferences";
import { usesCourses } from "../preferences/profile";
import { languageOf, nameIn } from "./api";
import { CoursePicker } from "./CoursePicker";
import { type Filed, useFiling } from "./filing";
import { useCourse } from "./queries";

/**
 * The course part of a menu, for a Library item, a card set and a document (46-courses.md §4.3.1): `items` go among the
 * menu's own, `picker` beside the menu, since the menu is gone by the time a course is chosen. Neither
 * for anyone Courses are not for.
 */
export function useFilingMenu(thing: Filed | undefined, trigger: RefObject<HTMLElement | null>) {
  const intl = useIntl();
  const allowed = usesCourses(useMe().data);
  const file = useFiling();
  const [choosing, setChoosing] = useState(false);
  if (!allowed || thing === undefined) return { items: null, picker: null };
  // A Library item is added to one more course; anything else is in one, so choosing another moves it.
  const moving = thing.home === "library" ? null : (thing.courses[0] ?? null);
  const leaving = thing.here === undefined ? thing.courses : [thing.here];
  const [only] = leaving;
  const takeOut = (course: string) => void file(thing, { from: course, to: null });
  return {
    items: (
      <>
        <DropdownItem icon={<FolderInput strokeWidth={2} />} onClick={() => setChoosing(true)}>
          {intl.formatMessage({ id: moving === null ? "filing.add" : "filing.move" })}
        </DropdownItem>
        {only === undefined ? null : leaving.length === 1 ? (
          <DropdownItem icon={<FolderOutput strokeWidth={2} />} onClick={() => takeOut(only)}>
            {intl.formatMessage({ id: "filing.takeOut" })}
          </DropdownItem>
        ) : (
          <DropdownSub>
            <DropdownSubTrigger icon={<FolderOutput strokeWidth={2} />}>
              {intl.formatMessage({ id: "filing.takeOut.several" })}
            </DropdownSubTrigger>
            <DropdownContent>
              {leaving.map((course) => (
                <CourseItem key={course} id={course} onChoose={() => takeOut(course)} />
              ))}
            </DropdownContent>
          </DropdownSub>
        )}
      </>
    ),
    picker: choosing ? (
      <CoursePicker
        title={thing.title}
        courses={thing.courses}
        moving={moving}
        onChoose={(course) => void file(thing, { from: moving, to: course })}
        onClose={() => setChoosing(false)}
        finalFocus={trigger}
      />
    ) : null,
  };
}

/** One course by name. It can be chosen once its name is known: nothing unnamed is taken out of. */
function CourseItem({ id, onChoose }: { id: string; onChoose: () => void }) {
  const intl = useIntl();
  const course = useCourse(id);
  return (
    <DropdownItem disabled={course.data === undefined} onClick={onChoose}>
      {course.data === undefined ? (
        intl.formatMessage({
          id: course.isError ? "filing.dialog.failed" : "filing.dialog.loading",
        })
      ) : (
        <bdi>{nameIn(languageOf(intl), course.data)}</bdi>
      )}
    </DropdownItem>
  );
}
