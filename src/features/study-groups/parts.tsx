import type { ReactNode } from "react";
import { useIntl } from "react-intl";
import { Button } from "../../components/button";
import { StateMessage } from "../../components/state-message";
import { ApiError } from "../../lib/api";
import "./groups.css";

/** One section of a group's page: its heading, what can be done with it, and what it holds. */
export function Section({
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
    <section className="eulen-groups-section" aria-labelledby={id}>
      <div className="eulen-groups-section-head">
        <h2 className="eulen-groups-heading" id={id} tabIndex={-1}>
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A section that didn't load, with the way to try again. */
export function Failed({
  error,
  onRetry,
  title,
}: {
  error: unknown;
  onRetry: () => void;
  title: string;
}) {
  const intl = useIntl();
  return (
    <StateMessage
      tone="failure"
      headingLevel={3}
      title={title}
      action={
        <Button variant="outline" size="sm" onClick={onRetry}>
          {intl.formatMessage({ id: "chat.tryAgain" })}
        </Button>
      }
      reference={error instanceof ApiError ? error.correlationId : null}
    />
  );
}

/** The next page of a section's list: Show more, or that it didn't load, with the way to try again. */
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
  const intl = useIntl();
  if (failed) {
    return (
      <div className="eulen-groups-more" role="alert">
        <span>{intl.formatMessage({ id: "groups.moreFailed" })}</span>
        <Button variant="outline" size="sm" onClick={onMore}>
          {intl.formatMessage({ id: "chat.tryAgain" })}
        </Button>
      </div>
    );
  }
  if (!hasMore) return null;
  return (
    <div>
      <Button
        variant="ghost"
        size="sm"
        loading={loading}
        loadingLabel={intl.formatMessage({ id: "groups.loadingMore" })}
        onClick={onMore}
      >
        {intl.formatMessage({ id: "groups.more" })}
      </Button>
    </div>
  );
}
