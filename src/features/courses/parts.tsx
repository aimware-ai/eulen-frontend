import type { ReactNode } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import type { Exam } from "../exams/api";
import type { MessageId } from "./messages";

/** What the parts of a course's page are made of (46-courses.md §4.3). */

export function useT() {
  const intl = useIntl();
  return (id: MessageId, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
}

/** A part of the course page: a heading, an optional action beside it, then its content. */
export function Part({
  id,
  title,
  action,
  children,
}: {
  id: string;
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="eulen-courses-section" aria-labelledby={id}>
      <div className="eulen-courses-part-head">
        <h3 className="eulen-courses-heading" id={id}>
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A part's own failure, in place, with Try again: the rest of the page stays usable. */
export function PartFailure({ message, onRetry }: { message: string; onRetry: () => void }) {
  const t = useT();
  return (
    <div className="eulen-courses-failure" role="alert">
      <span>{message}</span>
      <Button variant="outline" size="sm" onClick={onRetry}>
        {t("courses.tryAgain")}
      </Button>
    </div>
  );
}

/** Loading the next page of a list: Show more, or its failure with Try again. */
export function More({
  hasMore,
  loading,
  failed,
  onMore,
}: {
  hasMore: boolean;
  loading: boolean;
  failed: boolean;
  onMore: () => void;
}) {
  const t = useT();
  if (failed) return <PartFailure message={t("courses.moreFailed")} onRetry={onMore} />;
  if (!hasMore) return null;
  return (
    <Button
      variant="ghost"
      size="sm"
      className="eulen-courses-more"
      loading={loading}
      onClick={onMore}
    >
      {t("courses.more")}
    </Button>
  );
}

/** Setting up preparation for the course, starting from a saved exam's day and time where there is one. */
export function prepareHref(courseId: string, exam: Exam | undefined): string {
  const address = `/tasks/new?course=${courseId}`;
  if (exam === undefined) return address;
  const time = exam.at_time === null ? "" : `&time=${exam.at_time.slice(0, 5)}`;
  return `${address}&date=${exam.on_date}${time}`;
}
