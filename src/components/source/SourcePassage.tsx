import { type MouseEvent, useId } from "react";
import { useIntl } from "react-intl";
import { RetractedBadge } from "./Retracted";
import "./source.css";

/** Between the title and the page, so they read as two words; the flex layout draws no gap from it. */
const SPACE = " ";

export interface SourcePassageProps {
  /** The document's title, as the backend verified it (`CitationResponse.document_title`). */
  title: string;
  /** Its page, where it has one. */
  page?: number | null | undefined;
  /** The quoted words, when they are shown. */
  quote?: string | undefined;
  /** It is a paper known to have been retracted: said beside its title. */
  retracted?: boolean | undefined;
  /**
   * Opens the source. Its title becomes a button whose hit area covers the nearest positioned
   * ancestor (a source row), as a card's title does, so nothing else is nested inside it.
   */
  onOpen?: ((event: MouseEvent<HTMLButtonElement>) => void) | undefined;
}

/**
 * A source as Eulen cites it: the document's title, its page, and the quoted words beside the evidence
 * rule. Shared by an answer's citation popover and the source list, so a source reads the same
 * wherever it appears. The title and the quote each resolve their own direction; a page keeps the
 * digits it was written with, because a locator is content, not interface (FRONTEND_TECH_STACK.md §5.4).
 */
export function SourcePassage({
  title,
  page,
  quote,
  retracted = false,
  onOpen,
}: SourcePassageProps) {
  const intl = useIntl();
  const retractedId = useId();
  const titleText = (
    <bdi dir="auto" className="eulen-source-title">
      {title}
    </bdi>
  );
  return (
    <>
      <p className="eulen-source-heading">
        {onOpen ? (
          <button
            type="button"
            className="eulen-source-open"
            aria-describedby={retracted ? retractedId : undefined}
            onClick={onOpen}
          >
            {titleText}
          </button>
        ) : (
          titleText
        )}
        {SPACE}
        {page === undefined || page === null ? null : (
          <span className="eulen-source-page">
            {intl.formatMessage({ id: "source.page" }, { page: String(page) })}
          </span>
        )}
        {retracted ? (
          <>
            {SPACE}
            <RetractedBadge id={retractedId} />
          </>
        ) : null}
      </p>
      {quote === undefined || quote === "" ? null : (
        <blockquote className="eulen-source-quote" dir="auto">
          {quote}
        </blockquote>
      )}
    </>
  );
}
