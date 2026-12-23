import { Search } from "lucide-react";
import { type RefObject, useId, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import { Input } from "../../components/input";
import {
  Modal,
  ModalBody,
  ModalClose,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from "../../components/modal";
import { Placeholder } from "../../components/placeholder";
import { Radio, RadioGroup } from "../../components/radio";
import { isolate } from "../../lib/i18n/isolate";
import type { MessageId as AppMessageId } from "../../lib/i18n/messages";
import { type Course, type CourseRef, languageOf, nameIn } from "./api";
import type { FilingMessageId } from "./filing-messages";
import {
  useActiveCourses,
  useCourse,
  useCourseSearch,
  useMyCourses,
  useSettledQuery,
} from "./queries";
import "./courses.css";

/** One course offered: what names it, and its university where another's could be meant. */
type Offered = CourseRef & { university?: Course["university"] };

/** Courses offered under one heading. */
interface Group {
  id: "active" | "plan" | "found";
  courses: readonly Offered[];
}

/**
 * The one way to choose a course for something (46-courses.md §4.3.1): the courses the person is working
 * in, then their study plan, and any course by search. A course it is in already is shown as that, and
 * cannot be chosen again.
 */
export function CoursePicker({
  title,
  courses,
  moving,
  onChoose,
  onClose,
  finalFocus,
}: {
  /** What is being filed, as shown. */
  title: string;
  /** The courses it is in. */
  courses: readonly string[];
  /** The one it leaves for the course chosen, where it can only be in one; null where it is added. */
  moving: string | null;
  onChoose: (courseId: string) => void;
  onClose: () => void;
  /** Where focus goes as it closes: the menu that opened it, whose item is gone by then. */
  finalFocus: RefObject<HTMLElement | null>;
}) {
  const intl = useIntl();
  const locale = languageOf(intl);
  const t = (id: FilingMessageId | AppMessageId, values?: Record<string, string>) =>
    intl.formatMessage({ id }, values);
  const headings = useId();
  const search = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState("");
  const [chosen, setChosen] = useState<string | null>(null);
  const query = useSettledQuery(typed);
  const active = useActiveCourses();
  const plan = useMyCourses();
  const found = useCourseSearch(query);
  const now = useCourse(moving).data;

  const searching = query !== "";
  const offered: Group[] = [];
  if (searching) {
    offered.push({ id: "found", courses: found.data ?? [] });
  } else {
    const working = (active.data ?? []).map(({ course }) => course);
    const known = new Set(working.map((course) => course.id));
    offered.push(
      { id: "active", courses: working },
      {
        id: "plan",
        courses: (plan.data ?? []).map((each) => each.course).filter(({ id }) => !known.has(id)),
      },
    );
  }
  const groups = offered.filter((group) => group.courses.length > 0);
  const sources = searching ? [found] : [active, plan];
  const loading = sources.some((source) => source.isLoading);
  const failed = sources.filter((source) => source.isError && source.data === undefined);

  const line = (course: Offered) =>
    [
      courses.includes(course.id) ? t("filing.dialog.here") : null,
      course.code,
      course.university === undefined ? null : nameIn(locale, course.university),
    ]
      .filter((part) => part !== null)
      .join(" · ");

  return (
    <Modal open onOpenChange={(open) => (open ? undefined : onClose())}>
      <ModalContent placement="top" initialFocus={search} finalFocus={finalFocus}>
        <ModalHeader>
          <ModalTitle>{t("filing.dialog.title", { title: isolate(title) })}</ModalTitle>
          <ModalDescription>
            {now === undefined
              ? t("filing.dialog.hint")
              : t("filing.dialog.now", { course: isolate(nameIn(locale, now)) })}
          </ModalDescription>
        </ModalHeader>
        <ModalBody className="eulen-course-picker">
          <Input
            ref={search}
            type="search"
            aria-label={t("filing.dialog.search")}
            placeholder={t("filing.dialog.search")}
            leadingIcon={<Search strokeWidth={2} />}
            value={typed}
            maxLength={200}
            onValueChange={(value) => {
              setTyped(value);
              // What was chosen may leave the list with the next search: nothing unseen is confirmed.
              setChosen(null);
            }}
            dir="auto"
          />
          <div className="eulen-course-picker-results" aria-busy={loading || undefined}>
            {groups.length > 0 ? (
              <RadioGroup
                aria-label={t("filing.dialog.list")}
                size="sm"
                value={chosen}
                onValueChange={(id) => setChosen(id)}
              >
                {groups.map((group) => (
                  <div
                    key={group.id}
                    // A fieldset cannot hold part of a radio group.
                    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
                    role="group"
                    aria-labelledby={`${headings}-${group.id}`}
                    className="eulen-course-picker-group"
                  >
                    <p id={`${headings}-${group.id}`} className="eulen-courses-label">
                      {t(`filing.dialog.${group.id}`)}
                    </p>
                    {group.courses.map((course) => (
                      <Radio
                        key={course.id}
                        value={course.id}
                        disabled={courses.includes(course.id)}
                        label={<bdi>{nameIn(locale, course)}</bdi>}
                        description={line(course) === "" ? undefined : <bdi>{line(course)}</bdi>}
                      />
                    ))}
                  </div>
                ))}
              </RadioGroup>
            ) : null}
            {loading ? (
              <>
                <output className="eulen-visually-hidden">{t("filing.dialog.loading")}</output>
                <Placeholder variant="rows" count={3} />
              </>
            ) : null}
            {failed.length > 0 ? (
              <div className="eulen-courses-failure" role="alert">
                <span>{t("filing.dialog.failed")}</span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => failed.forEach((source) => void source.refetch())}
                >
                  {t("chat.tryAgain")}
                </Button>
              </div>
            ) : null}
            {groups.length === 0 && !loading && failed.length === 0 ? (
              <p className="eulen-courses-said">
                {t(searching ? "filing.dialog.none" : "filing.dialog.empty")}
              </p>
            ) : null}
          </div>
        </ModalBody>
        <ModalFooter>
          <ModalClose>{t("modal.cancel")}</ModalClose>
          <Button
            variant="primary"
            disabled={chosen === null}
            onClick={() => {
              if (chosen === null) return;
              onChoose(chosen);
              onClose();
            }}
          >
            {t(moving === null ? "filing.dialog.confirm.add" : "filing.dialog.confirm.move")}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
