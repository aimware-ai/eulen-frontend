import { ButtonLink } from "../../components/button";
import { isolate } from "../../lib/i18n/isolate";
import { useDue, useNewCards, useSets } from "../cards/queries";
import { useRouterAnchor } from "../chat/anchor";
import { useT } from "./parts";
import { useReadingPosition } from "./queries";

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
export function NextStep({ courseId }: { courseId: string }) {
  const t = useT();
  const renderLink = useRouterAnchor();
  const due = useDue(courseId);
  const sets = useSets({ course: courseId });
  const fresh = useNewCards(courseId);
  const reading = useReadingPosition(courseId);

  if ([due, sets, reading].some((source) => source.isLoading)) {
    return <div className="eulen-course-next" aria-hidden="true" />;
  }

  const dueCount = due.data?.total_due ?? 0;
  const left = reading.data ?? null;
  /** In order of what matters first; each is null where it does not apply. */
  const steps: (Step | null)[] = [
    dueCount === 0
      ? null
      : {
          words: t("courses.cards.due", { count: dueCount }),
          href: `/cards/review?course=${courseId}`,
          action: t("courses.cards.review"),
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
