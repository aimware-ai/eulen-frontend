import { ButtonLink } from "../../components/button";
import { isolate } from "../../lib/i18n/isolate";
import { surfaceAccess, useCapabilities, useFreeAnswer } from "../capabilities";
import { useDue, useExamCards, useMissed, useNewCards, useSets } from "../cards/queries";
import { useRouterAnchor } from "../chat/anchor";
import type { Exam } from "../exams/api";
import { useExams } from "../exams/queries";
import { prepareHref, useT } from "./parts";
import { useReadingPosition } from "./queries";

/** How near an exam is to lead the page. One further off would hide due cards for weeks; its date is listed. */
const EXAM_NEXT_STEP_DAYS = 14;

/** One line, and the one thing to do about it. */
interface Step {
  words: string;
  href: string;
  action: string;
}

/**
 * The first thing worth doing in this course now (46-courses.md §4.3), one line and one action, and
 * nothing where none applies. It waits for every source, so a later step is never shown and then
 * replaced, and a source that failed only leaves its own step out.
 */
export function NextStep({ courseId, teaching }: { courseId: string; teaching: boolean }) {
  const t = useT();
  const renderLink = useRouterAnchor();
  const exams = useExams(courseId);
  const exam = exams.data?.find(({ days_left: days }) => days >= 0 && days <= EXAM_NEXT_STEP_DAYS);
  const examCards = useExamCards(teaching ? null : (exam?.id ?? null));
  const capabilities = useCapabilities();
  const freeUsed = useFreeAnswer() === "used";
  const due = useDue(courseId);
  const sets = useSets({ course: courseId });
  const fresh = useNewCards(courseId);
  const missed = useMissed(courseId);
  const reading = useReadingPosition(courseId);

  if (
    [exams, examCards, capabilities, due, sets, missed, reading].some((source) => source.isLoading)
  ) {
    return <div className="eulen-course-next" aria-hidden="true" />;
  }

  /** What helps most before it: its cards, then Max's preparation, then asking about the course. */
  const examStep = (next: Exam): Step => {
    const words = t("courses.next.exam", { days: next.days_left });
    if (teaching) {
      return { words, href: `/?course=${courseId}&start=exam`, action: t("courses.exams.new") };
    }
    if (
      examCards.data !== undefined &&
      examCards.data.coming_due + examCards.data.not_started > 0
    ) {
      const href = `/cards/review?course=${courseId}&exam=${next.id}`;
      return { words, href, action: t("courses.dates.cards.review") };
    }
    if (next.days_left > 0 && surfaceAccess(capabilities.data, "agent_tasks") === "entitled") {
      return { words, href: prepareHref(courseId, next), action: t("courses.prep.new") };
    }
    // Asking needs a plan once the free answer is used; writing cards does not.
    return freeUsed
      ? { words, href: `/cards/new?course=${courseId}`, action: t("courses.cards.new") }
      : { words, href: `/?course=${courseId}`, action: t("courses.course.ask") };
  };
  const dueCount = due.data?.total_due ?? 0;
  const missedCount = missed.data?.total ?? 0;
  const left = reading.data ?? null;
  /** In order of what matters first; each is null where it does not apply. */
  const steps: (Step | null)[] = [
    exam === undefined ? null : examStep(exam),
    dueCount === 0
      ? null
      : {
          words: t("courses.cards.due", { count: dueCount }),
          href: `/cards/review?course=${courseId}`,
          action: t("courses.cards.review"),
        },
    // After what is due, which already brings back a card missed today; before anything new.
    missedCount === 0
      ? null
      : {
          words: t("courses.cards.missed", { count: missedCount }),
          href: `/cards/review?course=${courseId}&missed=true`,
          action: t("courses.cards.goOver"),
        },
    fresh === null
      ? null
      : {
          words: t("courses.cards.fresh", { count: fresh.count }),
          href: `/cards/${fresh.set.id}/study?scope=all`,
          action: t("courses.cards.start"),
        },
    left === null
      ? null
      : {
          words: t("courses.next.reading", { title: isolate(left.title), page: left.page }),
          href: `/read/library/${left.item_id}?page=${left.page}`,
          action: t("courses.next.read"),
        },
  ];
  const step = steps.find((each) => each !== null);
  if (step === undefined) return null;
  return (
    <section className="eulen-course-next" aria-labelledby="eulen-course-next">
      <p className="eulen-course-next-words">
        <span className="eulen-courses-label" id="eulen-course-next">
          {t("courses.next.title")}
        </span>
        <span className="eulen-courses-row-title">{step.words}</span>
      </p>
      <ButtonLink href={step.href} render={renderLink} variant="outline" size="sm">
        {step.action}
      </ButtonLink>
    </section>
  );
}
