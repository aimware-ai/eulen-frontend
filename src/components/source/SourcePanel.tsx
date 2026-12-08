import type { ReactNode } from "react";
import { useIntl } from "react-intl";
import { Button } from "../button";
import { Placeholder } from "../placeholder";
import "./source.css";

/**
 * The page's picture (eulen-backend `GET /v1/citations/{id}/page`, fetched by the screen into a `blob:`
 * address): `none` where the backend has no picture for the source.
 */
export type SourcePagePicture =
  | { status: "none" }
  | { status: "loading" }
  | { status: "ready"; src: string; width?: number | undefined; height?: number | undefined }
  | { status: "failed"; onRetry?: (() => void) | undefined };

export interface SourcePanelProps {
  /** The document's title: names the picture. The frame heads the panel with it. */
  title: string;
  /** Its page, where it has one. Kept in the digits it was written with (a locator is content). */
  page?: number | null | undefined;
  /** The verified quoted words. */
  quote?: string | null | undefined;
  picture: SourcePagePicture;
  /** One action under the quote: Save to Library (26-library.md §4.5). */
  action?: ReactNode;
}

/**
 * A source opened beside its answer (components/SourcePanel.md, 20-chat.md §5.7): the page, the page's
 * picture where the backend has one, and the cited words beside the evidence rule. The workspace frame
 * supplies its heading (the title) and its close, beside the conversation or in a sheet.
 */
export function SourcePanel({ title, page, quote, picture, action }: SourcePanelProps) {
  const intl = useIntl();
  const pageText =
    page === undefined || page === null
      ? null
      : intl.formatMessage({ id: "source.page" }, { page: String(page) });
  return (
    <div className="eulen-source-panel">
      {pageText ? <p className="eulen-source-panel-page">{pageText}</p> : null}
      {picture.status === "loading" ? (
        <div className="eulen-source-panel-picture">
          <Placeholder variant="block" ratio={0.77} />
          <output className="eulen-visually-hidden">
            {intl.formatMessage({ id: "sourcePanel.pictureLoading" })}
          </output>
        </div>
      ) : null}
      {picture.status === "ready" ? (
        <img
          className="eulen-source-panel-picture"
          src={picture.src}
          width={picture.width}
          height={picture.height}
          alt={
            pageText
              ? intl.formatMessage({ id: "sourcePanel.pictureAlt" }, { title, page: String(page) })
              : intl.formatMessage({ id: "sourcePanel.pictureAltNoPage" }, { title })
          }
          decoding="async"
        />
      ) : null}
      {picture.status === "failed" ? (
        <div className="eulen-source-panel-failed" role="alert">
          <p dir="auto">{intl.formatMessage({ id: "sourcePanel.pictureFailed" })}</p>
          {picture.onRetry ? (
            <Button variant="outline" size="sm" onClick={picture.onRetry}>
              {intl.formatMessage({ id: "sourcePanel.retry" })}
            </Button>
          ) : null}
        </div>
      ) : null}
      {quote ? (
        <blockquote className="eulen-source-quote eulen-source-panel-quote" dir="auto">
          {quote}
        </blockquote>
      ) : null}
      {action === undefined || action === null ? null : (
        <div className="eulen-source-panel-action">{action}</div>
      )}
    </div>
  );
}
