import { Link } from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { useIntl } from "react-intl";
import { Button, ButtonLink } from "../../components/button";
import type { MessageId } from "../../lib/i18n/messages";
import { logger } from "../../lib/log/log";
import "./shell.css";

/**
 * The two screens the root route shows itself: an address with no screen, and a screen that failed.
 * Kept apart from the rest of the shell, with few dependencies, because the root route is part of the
 * initial JavaScript (FRONTEND_TECH_STACK.md §8.1 D).
 */

const log = logger("app");

function useT() {
  const intl = useIntl();
  return (id: MessageId) => intl.formatMessage({ id });
}

function Fallback({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="eulen-frame">
      <main className="eulen-frame-main" id="main" tabIndex={-1} data-kind="public">
        <div className="eulen-page">
          <h1 className="eulen-page-title">{title}</h1>
          {children}
        </div>
      </main>
    </div>
  );
}

/** An address that matches no screen. */
export function NotFoundScreen() {
  const t = useT();
  return (
    <Fallback title={t("notFound.title")}>
      <p className="eulen-page-lead">{t("notFound.body")}</p>
      <ButtonLink variant="primary" render={<Link to="/" />} href="/">
        {t("notFound.home")}
      </ButtonLink>
    </Fallback>
  );
}

/**
 * A file the page needs is gone because Eulen was updated while it was open (FRONTEND_TECH_STACK.md
 * §8.3, "Version skew"): the browser names it in its own words, which differ by engine.
 */
export function isStaleBuild(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return /dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS/i.test(
    error.message,
  );
}

/**
 * A screen that failed to render. After an update, it says so and offers to reload; otherwise it says
 * something went wrong. Reloading is always the student's choice, so it never loops.
 */
export function ErrorScreen({ error }: { error: unknown }) {
  const t = useT();
  const stale = isStaleBuild(error);
  useEffect(() => {
    // An update is expected and needs no report; anything else is a fault to look at.
    if (stale) log.info("A file from an earlier version is gone; offered a reload");
    else log.error("A screen failed to render: {error}", { error });
  }, [error, stale]);
  return (
    <Fallback title={t(stale ? "error.updated.title" : "error.title")}>
      <p className="eulen-page-lead">{t(stale ? "error.updated.body" : "error.body")}</p>
      <Button variant="primary" onClick={() => window.location.reload()}>
        {t("error.reload")}
      </Button>
    </Fallback>
  );
}
