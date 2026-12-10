import type { useRender } from "@base-ui/react/use-render";
import { useEffect, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { AttachmentChip, type AttachmentItem, type AttachmentStatus } from "./AttachmentChip";

export interface AttachmentListProps {
  items: readonly AttachmentItem[];
  /** Removes one, by its `id`. Without it the chips have no remove buttons (a sent message). */
  onRemove?: ((id: string) => void) | undefined;
  /** Tries a failed one again, by its `id`. */
  onRetry?: ((id: string) => void) | undefined;
  /**
   * Where focus goes when the student removes the last chip, since it cannot stay on a button that
   * is gone: the Composer's field, for example. Without it, the list itself takes focus.
   */
  onEmptied?: (() => void) | undefined;
  /** Names the list. Default "Attachments". */
  label?: string | undefined;
  className?: string;
  /** How a ready file's `href` is rendered (the app's router anchor). */
  renderLink?: useRender.RenderProp | undefined;
}

/**
 * What changed that is worth saying, between two looks at the list: a file that became ready, or one
 * that failed. Starting work is not announced: the student just chose the file, and the chip says it.
 */
function announcementFor(
  previous: ReadonlyMap<string, AttachmentStatus>,
  items: readonly AttachmentItem[],
  say: (item: AttachmentItem) => string | null,
): string | null {
  const lines: string[] = [];
  for (const item of items) {
    const before = previous.get(item.id);
    if (before === undefined || before === item.status) continue;
    const line = say(item);
    if (line !== null) lines.push(line);
  }
  return lines.length === 0 ? null : lines.join(" ");
}

/**
 * The files attached to a message, as a row of chips that wraps. One polite live region speaks for
 * the whole row (12-design-system.md §5), so several files finishing together are one announcement.
 * Removing a chip moves focus to the chip that takes its place, so the keyboard keeps its place,
 * unless the student has already put focus somewhere else.
 */
export function AttachmentList({
  items,
  onRemove,
  onRetry,
  onEmptied,
  label,
  className,
  renderLink,
}: AttachmentListProps) {
  const intl = useIntl();
  const list = useRef<HTMLUListElement>(null);
  const [announcement, setAnnouncement] = useState("");
  const statuses = useRef<ReadonlyMap<string, AttachmentStatus>>(new Map());

  useEffect(() => {
    const said = announcementFor(statuses.current, items, (item) => {
      if (item.status === "ready") {
        return intl.formatMessage({ id: "attachment.announce.ready" }, { name: item.name });
      }
      if (item.status === "failed") {
        const message =
          item.error !== undefined && item.error !== ""
            ? item.error
            : intl.formatMessage({ id: "attachment.status.failed" });
        return intl.formatMessage(
          { id: "attachment.announce.failed" },
          { name: item.name, message },
        );
      }
      return null;
    });
    statuses.current = new Map(items.map((item) => [item.id, item.status]));
    if (said !== null) setAnnouncement(said);
  }, [items, intl]);

  const remove = (id: string) => {
    const buttons = [
      ...(list.current?.querySelectorAll<HTMLElement>(".eulen-attachment-remove") ?? []),
    ];
    const index = items.findIndex((item) => item.id === id);
    onRemove?.(id);
    // After the chip has gone: the next one's remove button, or the one before it, or the fallback.
    // Only if focus went with the removed button: a student who has already moved on (into the
    // message field, say) keeps their place, and what they type there is not sent to a chip.
    requestAnimationFrame(() => {
      const active = document.activeElement;
      if (active !== null && active !== document.body && !list.current?.contains(active)) return;
      const next = buttons[index + 1] ?? buttons[index - 1];
      if (next?.isConnected) {
        next.focus();
        return;
      }
      if (onEmptied) {
        onEmptied();
        return;
      }
      list.current?.focus();
    });
  };

  return (
    <div className={["eulen-attachment-list", className].filter(Boolean).join(" ")}>
      {items.length === 0 ? null : (
        <ul
          ref={list}
          className="eulen-attachment-row"
          aria-label={label ?? intl.formatMessage({ id: "composer.attachments" })}
          tabIndex={-1}
        >
          {items.map((item) => (
            <AttachmentChip
              key={item.id}
              attachment={item}
              onRemove={onRemove ? () => remove(item.id) : undefined}
              onRetry={onRetry ? () => onRetry(item.id) : undefined}
              renderLink={renderLink}
            />
          ))}
        </ul>
      )}
      <output className="eulen-visually-hidden">{announcement}</output>
    </div>
  );
}
