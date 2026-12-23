import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { CalendarPlus } from "lucide-react";
import { type FormEvent, type Ref, useId, useImperativeHandle, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button, ButtonLink } from "../../components/button";
import { DatePicker } from "../../components/date-picker";
import { isoFromDay, today as deviceToday } from "../../components/date-picker/calendar-date";
import { Input } from "../../components/input";
import {
  Modal,
  ModalBody,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from "../../components/modal";
import { Placeholder } from "../../components/placeholder";
import { TimePicker } from "../../components/time-picker";
import { toast } from "../../components/toast/toast";
import { useApiClient } from "../../lib/api";
import { isolate } from "../../lib/i18n/isolate";
import { saveBlob } from "../../lib/save-blob";
import { useExamCards } from "../cards/queries";
import { useRouterAnchor } from "../chat/anchor";
import { failureToast } from "../chat/failures";
import { languageOf, nameIn } from "../courses/api";
import { CoursePicker } from "../courses/CoursePicker";
import type { MessageId } from "../courses/messages";
import { useCourse } from "../courses/queries";
import { usesCourses } from "../preferences/profile";
import { deviceTimeZone, useMe } from "../preferences/usePreferences";
import {
  deleteExam,
  type Exam,
  fetchCalendar,
  MAX_DAYS_AHEAD,
  MAX_EXAM_COVERS,
  MAX_EXAM_TITLE,
  saveExam,
} from "./api";
import { daysAway, examDay } from "./format";
import { refreshExams, useExams } from "./queries";
import "../courses/courses.css";

/**
 * Exam dates (46-courses.md §4.5), on every plan: a course's own on its page, and all of them on
 * Courses, where one the catalogue has no course for is added too. Each is a date the person typed.
 * Inside the Courses section's words (`CoursesI18n`).
 */

function useT() {
  const intl = useIntl();
  return (id: MessageId, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
}

/** Downloads one exam, or all still ahead, as a file the phone's or computer's calendar opens. */
function CalendarButton({ exam }: { exam: Exam | null }) {
  const t = useT();
  const intl = useIntl();
  const client = useApiClient();
  const [pending, setPending] = useState(false);
  const download = async () => {
    setPending(true);
    try {
      saveBlob(await fetchCalendar(client, exam?.id ?? null), "eulen-exams.ics");
    } catch (error) {
      toast(failureToast(error, intl, t("courses.dates.calendar.failed"), () => void download()));
    } finally {
      setPending(false);
    }
  };
  return (
    <Button
      variant="ghost"
      size="sm"
      leadingIcon={<CalendarPlus strokeWidth={2} />}
      loading={pending}
      loadingLabel={t("courses.dates.calendar.pending")}
      onClick={() => void download()}
      {...(exam === null
        ? {}
        : { "aria-label": t("courses.dates.calendar.one", { title: exam.title }) })}
    >
      {t(exam === null ? "courses.dates.calendar.all" : "courses.dates.calendar")}
    </Button>
  );
}

/** What is left to go through before a course's exam, and the way into it. Nothing left, no line. */
function CardsBefore({ exam, courseId }: { exam: Exam; courseId: string }) {
  const t = useT();
  const renderLink = useRouterAnchor();
  const cards = useExamCards(exam.id).data;
  if (cards === undefined || cards.coming_due + cards.not_started === 0) return null;
  const words =
    cards.not_started === 0 ? "due" : cards.coming_due === 0 ? "unstarted" : "dueAndUnstarted";
  return (
    <div className="eulen-courses-due">
      <span>
        {t(`courses.dates.cards.${words}`, {
          due: cards.coming_due,
          unstarted: cards.not_started,
        })}
      </span>
      <ButtonLink
        href={`/cards/review?course=${courseId}&exam=${exam.id}`}
        render={renderLink}
        variant="outline"
        size="sm"
        aria-label={t("courses.dates.cards.reviewLabel", { title: exam.title })}
      >
        {t("courses.dates.cards.review")}
      </ButtonLink>
    </div>
  );
}

function ExamRow({
  exam,
  courseId,
  onEdit,
}: {
  exam: Exam;
  courseId: string | null;
  onEdit: () => void;
}) {
  const t = useT();
  const intl = useIntl();
  const past = exam.days_left < 0;
  return (
    <li className="eulen-courses-row eulen-courses-exam">
      <div className="eulen-courses-heading-group">
        <span className="eulen-courses-row-title">
          <bdi>{exam.title}</bdi>
        </span>
        <span className="eulen-courses-row-details">
          {courseId === null && exam.course !== null ? (
            <Link to="/courses/$courseId" params={{ courseId: exam.course.id }} dir="auto">
              {nameIn(languageOf(intl), exam.course)}
            </Link>
          ) : null}
          <time dateTime={exam.on_date}>{examDay(intl, exam)}</time>
          <span>{past ? t("courses.dates.past") : daysAway(intl, exam)}</span>
        </span>
        {exam.covers === null ? null : (
          <span className="eulen-courses-row-details">
            {t("courses.dates.covers.said", { covers: isolate(exam.covers) })}
          </span>
        )}
      </div>
      <div className="eulen-courses-exam-actions">
        {past ? null : <CalendarButton exam={exam} />}
        <Button
          variant="ghost"
          size="sm"
          onClick={onEdit}
          aria-label={t("courses.dates.editLabel", { title: exam.title })}
        >
          {t("courses.dates.edit")}
        </Button>
      </div>
      {past || courseId === null ? null : <CardsBefore exam={exam} courseId={courseId} />}
    </li>
  );
}

/**
 * The course an exam is of: what its cards, the course's next step and Eulen's preparation go by. Chosen
 * as a course is chosen everywhere else, and left out for an exam of something the catalogue lacks.
 */
function CourseField({
  examTitle,
  value,
  saved,
  onValueChange,
}: {
  examTitle: string;
  value: string | null;
  /** The course the exam is held under, by name, until the catalogue has answered. */
  saved: Exam["course"];
  onValueChange: (courseId: string | null) => void;
}) {
  const t = useT();
  const locale = languageOf(useIntl());
  const labelId = useId();
  const valueId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [choosing, setChoosing] = useState(false);
  const read = useCourse(value);
  const course = read.data ?? (saved?.id === value ? saved : undefined);
  return (
    <fieldset className="eulen-courses-exam-course" aria-labelledby={labelId}>
      <span className="eulen-field-label" id={labelId}>
        {t("courses.dates.course")}
      </span>
      {value === null ? null : (
        <span id={valueId}>
          {course === undefined ? (
            t(read.isError ? "courses.dates.course.unread" : "courses.dates.course.loading")
          ) : (
            <bdi>{nameIn(locale, course)}</bdi>
          )}
        </span>
      )}
      <div className="eulen-courses-exam-actions">
        <Button
          ref={trigger}
          variant="outline"
          size="sm"
          onClick={() => setChoosing(true)}
          {...(value === null ? {} : { "aria-describedby": valueId })}
        >
          {t(value === null ? "courses.dates.course.choose" : "courses.dates.course.change")}
        </Button>
        {value === null ? null : (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              onValueChange(null);
              trigger.current?.focus();
            }}
          >
            {t("courses.dates.course.clear")}
          </Button>
        )}
      </div>
      {choosing ? (
        <CoursePicker
          title={examTitle.trim() === "" ? t("courses.dates.course.thisExam") : examTitle.trim()}
          courses={value === null ? [] : [value]}
          moving={value}
          onChoose={onValueChange}
          onClose={() => setChoosing(false)}
          finalFocus={trigger}
        />
      ) : null}
    </fieldset>
  );
}

/** Adding an exam, or changing and removing one. Mounted anew each time it opens. */
function ExamForm({
  exam,
  courseId,
  onDone,
}: {
  exam: Exam | null;
  courseId: string | null;
  onDone: () => void;
}) {
  const t = useT();
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const me = useMe().data;
  const [title, setTitle] = useState(exam?.title ?? "");
  const [date, setDate] = useState<string | null>(exam?.on_date ?? null);
  const [time, setTime] = useState<string | null>(exam?.at_time?.slice(0, 5) ?? null);
  const [course, setCourse] = useState(exam === null ? courseId : (exam.course?.id ?? null));
  const [covers, setCovers] = useState(exam?.covers ?? "");
  const [checked, setChecked] = useState(false);
  const [pending, setPending] = useState<"save" | "remove" | null>(null);
  const first = deviceToday();

  const run = async (what: "save" | "remove", act: () => Promise<unknown>) => {
    setPending(what);
    try {
      await act();
      void refreshExams(queryClient);
      onDone();
    } catch (error) {
      toast(
        failureToast(
          error,
          intl,
          t(what === "save" ? "courses.dates.failed.save" : "courses.dates.failed.remove"),
          null,
        ),
      );
      setPending(null);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (pending !== null) return;
    setChecked(true);
    if (title.trim() === "" || date === null) return;
    void run("save", () =>
      saveExam(client, exam?.id ?? null, {
        title: title.trim(),
        course_id: course,
        on_date: date,
        at_time: time,
        timezone: exam?.timezone ?? me?.timezone ?? deviceTimeZone() ?? "UTC",
        covers: covers.trim() === "" ? null : covers.trim(),
      }),
    );
  };

  return (
    <form className="eulen-courses-exam-form" onSubmit={submit} noValidate>
      <ModalBody>
        <Input
          label={t("courses.dates.name")}
          placeholder={t("courses.dates.name.example")}
          value={title}
          onValueChange={setTitle}
          maxLength={MAX_EXAM_TITLE}
          dir="auto"
          autoComplete="off"
          {...(checked && title.trim() === "" ? { error: t("courses.dates.name.missing") } : {})}
        />
        {usesCourses(me) ? (
          <CourseField
            examTitle={title}
            value={course}
            saved={exam?.course ?? null}
            onValueChange={setCourse}
          />
        ) : null}
        <DatePicker
          label={t("courses.dates.date")}
          value={date}
          onValueChange={setDate}
          min={isoFromDay(first)}
          max={isoFromDay(first + MAX_DAYS_AHEAD - 1)}
          fullWidth
          {...(checked && date === null ? { error: t("courses.dates.date.missing") } : {})}
        />
        <TimePicker label={t("courses.dates.time")} value={time} onValueChange={setTime} />
        {time === null ? null : (
          <Button
            variant="ghost"
            size="sm"
            className="eulen-courses-more"
            onClick={() => setTime(null)}
          >
            {t("courses.dates.time.clear")}
          </Button>
        )}
        <Input
          label={t("courses.dates.covers")}
          placeholder={t("courses.dates.covers.example")}
          value={covers}
          onValueChange={setCovers}
          maxLength={MAX_EXAM_COVERS}
          dir="auto"
          autoComplete="off"
        />
      </ModalBody>
      <ModalFooter>
        {exam === null ? null : (
          <Button
            variant="ghost"
            disabled={pending === "save"}
            loading={pending === "remove"}
            loadingLabel={t("courses.dates.removing")}
            onClick={() => void run("remove", () => deleteExam(client, exam.id))}
          >
            {t("courses.dates.remove")}
          </Button>
        )}
        <Button
          type="submit"
          variant="primary"
          disabled={pending === "remove"}
          loading={pending === "save"}
          loadingLabel={t("courses.dates.saving")}
        >
          {t("courses.dates.save")}
        </Button>
      </ModalFooter>
    </form>
  );
}

/** Opens the form for a new exam, from the page's own button. */
export interface ExamDatesHandle {
  add: () => void;
}

/**
 * One course's exam dates (`courseId`), past ones included; or, with null, every one still ahead. Given a
 * `ref`, the page has its own button to add one, so this shows none.
 */
export function ExamDates({
  courseId,
  ref,
}: {
  courseId: string | null;
  ref?: Ref<ExamDatesHandle>;
}) {
  const t = useT();
  const headingId = useId();
  const exams = useExams(courseId);
  const [form, setForm] = useState<{ exam: Exam | null } | null>(null);
  // What the closing dialog still shows while it leaves.
  const [last, setLast] = useState<Exam | null>(null);
  const all = exams.data ?? [];
  const ahead = all.filter((exam) => exam.days_left >= 0);
  const listed =
    courseId === null ? ahead : [...ahead, ...all.filter((exam) => exam.days_left < 0)];
  const open = (exam: Exam | null) => {
    setLast(exam);
    setForm({ exam });
  };
  useImperativeHandle(ref, () => ({ add: () => open(null) }));
  const Heading = courseId === null ? "h2" : "h3";

  return (
    <section className="eulen-courses-section" aria-labelledby={headingId}>
      <div className="eulen-courses-part-head">
        <Heading className="eulen-courses-heading" id={headingId}>
          {t("courses.dates.title")}
        </Heading>
        {ref === undefined ? (
          <Button variant="ghost" size="sm" onClick={() => open(null)}>
            {t("courses.dates.add")}
          </Button>
        ) : null}
      </div>
      {exams.isPending ? (
        <Placeholder variant="rows" count={1} />
      ) : exams.isError && exams.data === undefined ? (
        <div className="eulen-courses-failure" role="alert">
          <span>{t("courses.dates.failed")}</span>
          <Button variant="outline" size="sm" onClick={() => void exams.refetch()}>
            {t("courses.tryAgain")}
          </Button>
        </div>
      ) : listed.length === 0 ? (
        <p className="eulen-courses-said">
          {t(courseId === null ? "courses.dates.empty.all" : "courses.dates.empty")}
        </p>
      ) : (
        <ul className="eulen-courses-list">
          {listed.map((exam) => (
            <ExamRow key={exam.id} exam={exam} courseId={courseId} onEdit={() => open(exam)} />
          ))}
        </ul>
      )}
      {ahead.length > 0 ? (
        <p className="eulen-courses-said">{t("courses.dates.calendar.reminds")}</p>
      ) : null}
      {ahead.length > 1 && courseId === null ? (
        <div className="eulen-courses-exam-actions">
          <CalendarButton exam={null} />
        </div>
      ) : null}
      <Modal open={form !== null} onOpenChange={(next) => (next ? undefined : setForm(null))}>
        <ModalContent size="sm">
          <ModalHeader>
            <ModalTitle>
              {t(last === null ? "courses.dates.form.add" : "courses.dates.form.edit")}
            </ModalTitle>
            <ModalDescription>{t("courses.dates.form.note")}</ModalDescription>
          </ModalHeader>
          <ExamForm
            key={last?.id ?? "new"}
            exam={last}
            courseId={courseId}
            onDone={() => setForm(null)}
          />
        </ModalContent>
      </Modal>
    </section>
  );
}
