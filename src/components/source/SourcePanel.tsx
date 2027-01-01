import type { ReactNode } from "react";
import { useIntl } from "react-intl";
import { Button } from "../button";
import { Placeholder } from "../placeholder";
import { RetractedNote } from "./Retracted";
import "./source.css";

/**
 * The page's picture (eulen-backend `GET /v1/citations/{id}/page`, fetched by the screen into a `blob:`
 * address): `none` where the backend has no picture for the source.
 */
export type SourcePagePicture =
  | { status: "none" }
  | {
      /** A picture is known to exist and is on its way: its size holds its place. */
      status: "loading";
      width: number;
      height: number;
    }
  | {
      status: "ready";
      src: string;
      width?: number | undefined;
      height?: number | undefined;
      /** The passage's rectangle on the page, as fractions of it (top-left origin), drawn over it. */
      highlight?: SourcePassageArea | null | undefined;
    }
  | {
      status: "failed";
      /** It is being tried again: Try again is busy, and keeps focus. */
      retrying?: boolean | undefined;
      onRetry?: (() => void) | undefined;
    };

/** A rectangle on a page as fractions of the page, top-left origin (eulen-backend `bbox`). */
export interface SourcePassageArea {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface SourcePanelProps {
  /** The document's title: names the picture. The frame heads the content with it. */
  title: string;
  /** Its page, where it has one. Kept in the digits it was written with (a locator is content). */
  page?: number | null | undefined;
  /** The verified quoted words. */
  quote?: string | null | undefined;
  /** It is a paper known to have been retracted: said, with what that means, above the quote. */
  retracted?: boolean | undefined;
  /** Only a source with a page has a picture. */
  picture: SourcePagePicture;
  /** One action under the quote: Save to Library (26-library.md §4.5). */
  action?: ReactNode;
  /**
   * The student's own file, open at the passage, in place of the page's picture (the reader in the
   * panel, 35-reader.md §4.2): it fills the panel below the quote and its action.
   */
  document?: ReactNode;
}

function clampFraction(value: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}

/**
 * A source opened beside its answer (components/SourcePanel.md, 20-chat.md §5.7), under its title: the
 * page, the cited words beside the evidence rule, what can be done with them, then the page's picture
 * where the backend has one. The workspace frame supplies its heading (the title) and its close, beside
 * the conversation or in a sheet.
 */
export function SourcePanel({
  title,
  page,
  quote,
  retracted = false,
  picture,
  action,
  document,
}: SourcePanelProps) {
  const intl = useIntl();
  const pageText =
    page === undefined || page === null
      ? null
      : intl.formatMessage({ id: "source.page" }, { page: String(page) });
  return (
    <div className="eulen-source-panel" data-document={document === undefined ? undefined : ""}>
      {pageText ? <p className="eulen-source-panel-page">{pageText}</p> : null}
      {retracted ? <RetractedNote /> : null}
      {quote ? (
        <blockquote className="eulen-source-quote eulen-source-panel-quote" dir="auto">
          {quote}
        </blockquote>
      ) : null}
      {action === undefined || action === null ? null : (
        <div className="eulen-source-panel-action">{action}</div>
      )}
      {picture.status === "loading" ? (
        <div className="eulen-source-panel-picture">
          <Placeholder variant="block" ratio={picture.width / picture.height} />
          <output className="eulen-visually-hidden">
            {intl.formatMessage({ id: "sourcePanel.pictureLoading" })}
          </output>
        </div>
      ) : null}
      {/* The page keeps its own geometry: its passage is placed from the page's left edge, unmirrored. */}
      {picture.status === "ready" && pageText ? (
        <div className="eulen-source-panel-plate" dir="ltr">
          <img
            className="eulen-source-panel-picture"
            src={picture.src}
            width={picture.width}
            height={picture.height}
            alt={intl.formatMessage(
              { id: "sourcePanel.pictureAlt" },
              { title, page: String(page) },
            )}
            decoding="async"
          />
          {picture.highlight === null || picture.highlight === undefined ? null : (
            <span
              className="eulen-source-panel-area"
              aria-hidden="true"
              style={{
                insetBlockStart: `${clampFraction(picture.highlight.top) * 100}%`,
                insetInlineStart: `${clampFraction(picture.highlight.left) * 100}%`,
                inlineSize: `${clampFraction(picture.highlight.width) * 100}%`,
                blockSize: `${clampFraction(picture.highlight.height) * 100}%`,
              }}
            />
          )}
        </div>
      ) : null}
      {picture.status === "failed" ? (
        <div className="eulen-source-panel-failed" role="alert">
          <p dir="auto">{intl.formatMessage({ id: "sourcePanel.pictureFailed" })}</p>
          {picture.onRetry ? (
            <Button
              variant="outline"
              size="sm"
              loading={picture.retrying === true}
              onClick={picture.onRetry}
            >
              {intl.formatMessage({ id: "sourcePanel.retry" })}
            </Button>
          ) : null}
        </div>
      ) : null}
      {document === undefined ? null : (
        <div className="eulen-source-panel-document">{document}</div>
      )}
    </div>
  );
}
