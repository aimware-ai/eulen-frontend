import { X } from "lucide-react";
import { useIntl } from "react-intl";
import { cue } from "../../lib/sound/sound";
import { IconButton } from "../button";
import {
  Card,
  CardAction,
  CardButton,
  CardDescription,
  CardHeader,
  CardMedia,
  CardTitle,
} from "../card";
import { fileKind, formatFileSize, splitName } from "./file";
import { FileTypeIcon } from "./FileTypeIcon";
import "./attachment.css";

export interface AttachmentPreviewProps {
  name: string;
  /** In bytes. */
  size: number;
  mime: string;
  /**
   * A picture of the file, for images: an address the caller already holds (a `blob:` address made
   * from the chosen file, or one the API returned). The preview never fetches anything itself.
   */
  src?: string | undefined;
  /** The document's pages, where the backend has counted them (`page_count`). */
  pages?: number | null | undefined;
  /** Opens the file. The whole card is then its button, named by the file's name. */
  onOpen?: (() => void) | undefined;
  /** Removes it. */
  onRemove?: (() => void) | undefined;
}

/**
 * A compact card for one attached file: its picture when it is an image, otherwise its kind's icon;
 * its name, kept whole at the extension; and its pages and size in the interface's digits.
 */
export function AttachmentPreview({
  name,
  size,
  mime,
  src,
  pages,
  onOpen,
  onRemove,
}: AttachmentPreviewProps) {
  const intl = useIntl();
  const kind = fileKind(mime, name);
  const { stem, extension } = splitName(name);
  const facts = [
    ...(pages === undefined || pages === null
      ? []
      : [intl.formatMessage({ id: "attachment.pages" }, { count: pages })]),
    formatFileSize(size, intl),
  ];
  const title = (
    <span className="eulen-attachment-name" dir="auto">
      <bdi className="eulen-attachment-stem">{stem}</bdi>
      {extension === "" ? null : <bdi className="eulen-attachment-extension">{extension}</bdi>}
    </span>
  );

  return (
    <Card size="sm" className="eulen-attachment-preview" data-kind={kind}>
      <CardMedia bleed ratio="4 / 3" className="eulen-attachment-preview-media">
        {src !== undefined && kind === "image" ? (
          // The name beside it says what it is; the picture adds no words of its own.
          <img src={src} alt="" decoding="async" />
        ) : (
          <span className="eulen-attachment-preview-icon" aria-hidden="true">
            <FileTypeIcon kind={kind} strokeWidth={1.5} />
          </span>
        )}
      </CardMedia>
      <CardHeader>
        <CardTitle>
          {onOpen ? (
            <CardButton
              onClick={(event) => {
                // Opening a file shows it on a surface of its own: `open`, not the press's `tap`.
                event.preventDefault();
                cue("open", { emphasis: "subtle" });
                onOpen();
              }}
            >
              {title}
            </CardButton>
          ) : (
            title
          )}
        </CardTitle>
        <CardDescription>
          {intl.formatList(facts, { type: "unit", style: "short" })}
        </CardDescription>
        {onRemove ? (
          <CardAction>
            <IconButton
              variant="ghost"
              size="xs"
              label={intl.formatMessage({ id: "chip.remove" }, { label: name })}
              onClick={(event) => {
                event.preventDefault();
                cue("close", { emphasis: "subtle" });
                onRemove();
              }}
            >
              <X strokeWidth={2} />
            </IconButton>
          </CardAction>
        ) : null}
      </CardHeader>
    </Card>
  );
}
