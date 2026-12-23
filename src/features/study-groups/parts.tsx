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
