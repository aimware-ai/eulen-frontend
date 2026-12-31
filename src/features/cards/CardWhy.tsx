import { useIntl } from "react-intl";
import { LinkButton } from "../../components/button";
import { RetractedBadge } from "../../components/source/Retracted";
import { isolate } from "../../lib/i18n/isolate";
import { useRouterAnchor } from "../chat/anchor";
import { readerHref } from "../reader/file";
import type { Card, CardEvidence } from "./api";
import { CardText } from "./CardText";
import { useT } from "./words";
import "./cards.css";

/** Where a card's words can be opened: the reader at their page, or the file itself with no page. */
function placeOf({ file, page }: CardEvidence): string | null {
  if (file === null) return null;
  const at = page === null ? {} : { page };
  if (file.kind !== "library_item") return readerHref("attachment", file.id, at);
  return page === null
    ? `/library/${encodeURIComponent(file.id)}`
    : readerHref("library", file.id, at);
}

/**
 * Why a card's answer is right, and where it is written (29-flashcards.md §4.8): shown only once the
 * answer is, since either would give it away. A card with neither shows nothing. During a session the
 * file opens in a new tab (`newTab`), so looking a page up never ends the session.
 */
export function CardWhy({
  card,
  newTab = false,
}: {
  card: Pick<Card, "explanation" | "evidence">;
  newTab?: boolean;
}) {
  const t = useT();
  const intl = useIntl();
  const renderLink = useRouterAnchor();
  const { explanation, evidence } = card;
  if (explanation === null && evidence === null) return null;
  const href = evidence === null ? null : placeOf(evidence);
  const title = evidence?.title?.trim() ?? "";
  return (
    <div className="eulen-cards-why">
      {explanation === null ? null : (
        <div>
          <p className="eulen-cards-label">{t("cards.why")}</p>
          <CardText text={explanation} />
        </div>
      )}
      {evidence === null ? null : (
        <figure className="eulen-cards-evidence">
          {/* The source's own words, as they are written there: plain text, never rendered. */}
          <blockquote dir="auto">{evidence.quote}</blockquote>
          <figcaption className="eulen-cards-muted">
            {title === "" ? null : <span>{t("cards.source.from", { title: isolate(title) })}</span>}
            {evidence.source_retracted ? <RetractedBadge /> : null}
            {href === null ? (
              evidence.page === null ? null : (
                <span>{t("cards.set.source.page", { page: evidence.page })}</span>
              )
            ) : (
              <LinkButton
                href={href}
                size="sm"
                underline="always"
                {...(newTab
                  ? {
                      target: "_blank",
                      rel: "noopener",
                      "aria-description": intl.formatMessage({ id: "cards.source.opensNew" }),
                    }
                  : { render: renderLink })}
              >
                {evidence.page === null
                  ? t("cards.source.open")
                  : t("cards.source.page", { page: evidence.page })}
              </LinkButton>
            )}
          </figcaption>
        </figure>
      )}
    </div>
  );
}
