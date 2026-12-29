import { useEffect, useState } from "react";
import { Button } from "../../../src/components/button";
import { StateMessage } from "../../../src/components/state-message";
import { AdminError } from "../lib/api";
import type { AdminMessageId } from "../lib/messages";
import { useT } from "../lib/t";
import { readFailureText } from "./act-form";
import { toPageStart } from "./page-start";
import { PerchedEulen, useSetMood } from "./perch";
import "./states.css";

/** Shown once a page has kept someone waiting this long: a quick answer never flashes it. */
const PATIENCE_MS = 250;

/** A page whose answer is on its way: Eulen thinks on the line, and the words say of what. */
export function Loading({ label }: { label: AdminMessageId }) {
  const t = useT();
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setWaited(true), PATIENCE_MS);
    return () => {
      window.clearTimeout(timer);
      // Someone waiting at the page's start is taken to its heading, now that it has one.
      requestAnimationFrame(() => {
        if (document.activeElement?.id === "main") toPageStart();
      });
    };
  }, []);
  return (
    <div className="admin-loading">
      {waited ? <LoadingEulen /> : null}
      <output className={waited ? "admin-loading-words" : "eulen-visually-hidden"}>
        {t(label)}
      </output>
    </div>
  );
}

function LoadingEulen() {
  const setMood = useSetMood();
  useEffect(() => {
    setMood("looking");
    return () => setMood("still");
  }, [setMood]);
  return <PerchedEulen size="medium" />;
}

/** A page that could not be shown: it does not exist, or its answer did not come. */
export function Problem({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const t = useT();
  const gone = error instanceof AdminError && error.kind === "not_found";
  return (
    <StateMessage
      tone={gone ? "unavailable" : "failure"}
      title={t(gone ? "problem.gone" : "problem.title")}
      description={gone ? t("problem.goneNote") : readFailureText(t, error)}
      character="failed"
      headingLevel={1}
      action={
        gone ? undefined : (
          <Button variant="primary" onClick={onRetry}>
            {t("problem.retry")}
          </Button>
        )
      }
    />
  );
}
