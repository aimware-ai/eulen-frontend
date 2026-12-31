import { useIntl } from "react-intl";
import { Button } from "../../../../src/components/button";
import { AssistantMessage } from "../../../../src/components/message";
import { Answer } from "../../../../src/features/answer";
import "../../../../src/features/writer/writer.css";
import { isolate } from "../../../../src/lib/i18n/isolate";

/*
 * Two of Product's demonstrations (product/showcases.tsx): the app's own components holding one moment
 * each. The frame around them is inert and hidden from assistive technology, since the words beside each
 * say what it shows.
 */

export interface CitedExchange {
  question: string;
  title: string;
  page: number;
  quote: string;
  /** The answer, its citation marked `[1]`. */
  answer: string;
}

export interface DraftChange {
  instruction: string;
  /** The paragraph before the change, kept as it is. */
  kept: string;
  removed: string;
  added: string;
}

/**
 * Where each `[n]` sits in `answer`, as the backend reports a citation's marker: UTF-16 offsets and the
 * citation it points at.
 */
function citationMarkers(answer: string): { start: number; end: number; citation_ids: string[] }[] {
  const markers: { start: number; end: number; citation_ids: string[] }[] = [];
  for (const match of answer.matchAll(/\[(\d+)\]/g)) {
    const start = match.index;
    const end = start + match[0].length;
    markers.push({ start, end, citation_ids: [`c${match[1]}`] });
  }
  return markers;
}

/** An answer citing one passage of the student's reading, as the app draws it. */
export function CitedAnswer({ exchange }: { exchange: CitedExchange }) {
  return (
    <AssistantMessage>
      <Answer
        content={exchange.answer}
        citations={[
          {
            id: "c1",
            quote: exchange.quote,
            document_title: exchange.title,
            page: exchange.page,
            bbox: null,
            char_start: 0,
            char_end: exchange.quote.length,
            source_retracted: false,
          },
        ]}
        citationMarkers={citationMarkers(exchange.answer)}
      />
    </AssistantMessage>
  );
}

/**
 * The Writer's review (`src/features/writer/Review.tsx`), drawn with its classes and words, holding one
 * suggested change.
 */
export function Review({ draft }: { draft: DraftChange }) {
  const intl = useIntl();
  const t = (id: string, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
  return (
    <section className="eulen-writer-review home-review">
      <div className="eulen-writer-review-bar">
        <div className="eulen-writer-review-heading">
          <h2 className="eulen-writer-review-title">{t("writer.review.title")}</h2>
          <p className="eulen-writer-review-asked" dir="auto">
            {t("writer.review.asked", { instruction: isolate(draft.instruction) })}
          </p>
          <p className="eulen-writer-muted">{t("writer.review.left", { count: 1 })}</p>
        </div>
      </div>
      <div className="eulen-writer-surface eulen-writer-readonly home-review-surface">
        <p>{draft.kept}</p>
        <fieldset className="eulen-writer-change">
          <legend className="eulen-writer-change-label">
            {t("writer.review.change", { n: 1, total: 1 })}
          </legend>
          <div className="eulen-writer-change-head">
            <div className="eulen-writer-change-actions">
              <Button variant="ghost" size="sm">
                {t("writer.review.reject")}
              </Button>
              <Button variant="ghost" size="sm">
                {t("writer.review.accept")}
              </Button>
            </div>
          </div>
          <div className="eulen-writer-change-body">
            <p>
              <del className="eulen-writer-del">{draft.removed}</del>
              <ins className="eulen-writer-ins">{draft.added}</ins>
            </p>
          </div>
        </fieldset>
      </div>
    </section>
  );
}
