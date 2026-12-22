import { FolderInput, FolderOutput } from "lucide-react";
import { type RefObject, useState } from "react";
import { useIntl } from "react-intl";
import { DropdownItem } from "../../components/dropdown";
import { useMe } from "../preferences/usePreferences";
import { usesCourses } from "../preferences/profile";
import { CoursePicker } from "./CoursePicker";
import { type Filed, useFiling } from "./filing";

/**
 * The course part of a menu, the same for a Library item and a card set (46-courses.md §4.3.1): `items` go
 * among the menu's own, `picker` beside the menu, since the menu is gone by the time a course is chosen.
 * Neither for anyone Courses are not for.
 */
export function useFilingMenu(thing: Filed | undefined, trigger: RefObject<HTMLElement | null>) {
  const intl = useIntl();
  const allowed = usesCourses(useMe().data);
  const file = useFiling();
  const [choosing, setChoosing] = useState(false);
  if (!allowed || thing === undefined) return { items: null, picker: null };
  return {
    items: (
      <>
        <DropdownItem icon={<FolderInput strokeWidth={2} />} onClick={() => setChoosing(true)}>
          {intl.formatMessage({ id: thing.course === null ? "filing.add" : "filing.move" })}
        </DropdownItem>
        {thing.course === null ? null : (
          <DropdownItem
            icon={<FolderOutput strokeWidth={2} />}
            onClick={() => void file(thing, null)}
          >
            {intl.formatMessage({ id: "filing.takeOut" })}
          </DropdownItem>
        )}
      </>
    ),
    picker: choosing ? (
      <CoursePicker
        title={thing.title}
        current={thing.course}
        onChoose={(course) => void file(thing, course)}
        onClose={() => setChoosing(false)}
        finalFocus={trigger}
      />
    ) : null,
  };
}
