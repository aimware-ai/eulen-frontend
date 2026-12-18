import { Link } from "@tanstack/react-router";
import { useIntl } from "react-intl";
import { EulenMark, EulenWordmark } from "../../components/brand";
import type { MessageId } from "../../lib/i18n/messages";
import "./shell.css";

/** The pieces both frames share: the skip link and the mark that leads home. */

export function useT() {
  const intl = useIntl();
  return (id: MessageId) => intl.formatMessage({ id });
}

/** "Skip to content", first in the tab order, visible when focused. */
export function SkipLink() {
  const t = useT();
  return (
    <a className="eulen-skip-link" href="#main">
      {t("app.skipToContent")}
    </a>
  );
}

/** The mark, as the link home; with the name beside it in the workspace's rail and on the public pages. */
export function HomeLink({ wordmark = false }: { wordmark?: boolean }) {
  const t = useT();
  return (
    <Link to="/" className="eulen-frame-home" aria-label={t("app.home")}>
      <EulenMark />
      {wordmark ? <EulenWordmark /> : null}
    </Link>
  );
}
