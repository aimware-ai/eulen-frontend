import { ArrowUp, BookOpen, Info, Paperclip, Square, WifiOff } from "lucide-react";
import {
  type DragEvent,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  useId,
  useRef,
  useState,
} from "react";
import { useIntl } from "react-intl";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { cue, TYPING_FIELD_PROPS } from "../../lib/sound/sound";
import { AttachmentList, AttachmentTrigger, type AttachmentItem } from "../attachment";
import { IconButton } from "../button";
import { Chip, ChipGroup } from "../chip";
import {
  Dropdown,
  DropdownContent,
  DropdownRadioGroup,
  DropdownRadioItem,
  DropdownTrigger,
} from "../dropdown";
import { joinIds } from "../field/Field";
import { useGrowingTextarea } from "../textarea/grow";
import "../field/text-field.css";
import "./composer.css";

/**
 * How a message sent while an answer is running meets it (eulen-backend `TurnRequestMode`): `queue`
 * runs after it, the default; `steer` stops it (keeping what it wrote) and runs next.
 */
export type SendMode = "queue" | "steer";

/** The one thing a turn is narrowed to (eulen-backend `ScopeRequest`), shown as a removable chip. */
export interface ComposerScope {
  /** What the student sees: the Library item's or the file's name. */
  label: string;
  /** Decides the chip's icon. */
  kind: "library_item" | "attachment";
  /** Goes back to automatic scope. */
  onRemove: () => void;
}

/** Why the message cannot be sent now, and what the student can do about it, from the caller. */
export interface ComposerBlock {
  /** The reason, in the caller's words (an unconfirmed email, a usage limit reached). */
  reason: ReactNode;
  /** A control that resolves it, if there is one ("Resend the link", "See plans"). */
  action?: ReactNode;
}

export interface ComposerProps {
  /** The draft. Controlled: where drafts live is the screen's choice, not the Composer's. */
  value: string;
  onValueChange: (value: string) => void;
  /**
   * Sends the draft. Called by Enter (outside an input method's composition) or the Send button,
   * only when the draft has words and nothing blocks it. The caller reads `value` (and `mode`).
   */
  onSend: () => void;
  /** The field's name. Default "Message". */
  label?: string | undefined;
  /** Default "Ask a question". */
  placeholder?: string | undefined;
  /** A turn of this thread is running: Send gives way to Stop while the draft is empty. */
  running?: boolean | undefined;
  /** Stops the running turn. Without it, no Stop is offered. */
  onStop?: (() => void) | undefined;
  /** The stop was asked for and has not landed yet: Stop shows it is working. */
  stopping?: boolean | undefined;
  /** How a message sent while `running` is handled. Offered only with `onModeChange`. */
  mode?: SendMode | undefined;
  onModeChange?: ((mode: SendMode) => void) | undefined;
  /** Files chosen with the picker or dropped on the Composer. Without it, nothing can be attached. */
  onAttach?: ((files: File[]) => void) | undefined;
  /** The picker's `accept`, from `GET /v1/capabilities/attachments`. */
  accept?: string | undefined;
  /** The attach button is off, for example at the backend's ten files per message. */
  attachDisabled?: boolean | undefined;
  /** The files on this message so far. */
  attachments?: readonly AttachmentItem[] | undefined;
  onRemoveAttachment?: ((id: string) => void) | undefined;
  onRetryAttachment?: ((id: string) => void) | undefined;
  /** The turn's narrowing, if the student chose one. */
  scope?: ComposerScope | undefined;
  /** Sending is not possible now, for a reason the caller states. The draft stays editable. */
  blocked?: ComposerBlock | undefined;
  /** The device has no connection: sending waits, and the draft stays. */
  offline?: boolean | undefined;
  /** The most lines the field grows to before it scrolls. Default 10. */
  maxRows?: number | undefined;
  /** The textarea, for focusing it from outside. */
  ref?: Ref<HTMLTextAreaElement>;
}

function assignRef<T>(ref: Ref<T> | undefined, value: T | null) {
  if (typeof ref === "function") ref(value);
  else if (ref) ref.current = value;
}

/** Enter that an input method is still composing with (Arabic, Japanese…) is the IME's, never a send. */
function isComposing(event: KeyboardEvent<HTMLTextAreaElement>): boolean {
  // Safari reports the Enter that ends a composition with `isComposing` false but key code 229.
  return event.nativeEvent.isComposing || event.keyCode === 229;
}

function hasFiles(event: DragEvent): boolean {
  return [...event.dataTransfer.types].includes("Files");
}

/**
 * Where the student writes to Eulen: a field that grows with its text, then scrolls; one primary
 * action, Send, which gives way to Stop while an answer runs and the draft is empty; files attached by
 * the picker or by dropping them; the turn's narrowing as a removable chip; and, while an answer runs,
 * a choice of whether the next message waits or goes now. The draft is never lost: not when sending is
 * blocked, not offline.
 */
export function Composer({
  value,
  onValueChange,
  onSend,
  label,
  placeholder,
  running = false,
  onStop,
  stopping = false,
  mode = "queue",
  onModeChange,
  onAttach,
  accept,
  attachDisabled = false,
  attachments,
  onRemoveAttachment,
  onRetryAttachment,
  scope,
  blocked,
  offline = false,
  maxRows = 10,
  ref,
}: ComposerProps) {
  const intl = useIntl();
  const reduced = useReducedMotion();
  const field = useRef<HTMLTextAreaElement | null>(null);
  const reasonId = useId();
  const [dragDepth, setDragDepth] = useState(0);
  const { shell } = useGrowingTextarea({ enabled: true, rows: 1, maxRows });

  const hasWords = value.trim() !== "";
  const held = offline || blocked !== undefined;
  const canSend = hasWords && !held;
  const canAttach = onAttach !== undefined && !attachDisabled && !held;
  const showStop = running && onStop !== undefined;
  // One primary action (CLAUDE.md §4.2): Send whenever there are words to send, Stop otherwise.
  const stopIsPrimary = showStop && !hasWords;
  const offerMode = running && onModeChange !== undefined;
  const focusField = () => requestAnimationFrame(() => field.current?.focus());

  const send = () => {
    if (!canSend) return;
    onSend();
  };

  const stop = () => {
    // Stopping a run is `close` (15-sound.md §4, "Generation stopped").
    cue("close");
    onStop?.();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey || isComposing(event)) return;
    event.preventDefault();
    if (!canSend) return;
    cue("tap", { input: "keyboard" });
    send();
  };

  const onDragEnter = (event: DragEvent<HTMLDivElement>) => {
    if (!canAttach || !hasFiles(event)) return;
    event.preventDefault();
    setDragDepth((depth) => depth + 1);
  };
  const onDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!canAttach || !hasFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  };
  // Leaving and dropping always count, so the hint never sticks when attaching turns off mid-drag.
  const onDragLeave = (event: DragEvent<HTMLDivElement>) => {
    if (!hasFiles(event)) return;
    setDragDepth((depth) => Math.max(0, depth - 1));
  };
  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    setDragDepth(0);
    if (!canAttach || !hasFiles(event)) return;
    event.preventDefault();
    const files = [...event.dataTransfer.files];
    if (files.length > 0) onAttach?.(files);
  };
  const dragging = canAttach && dragDepth > 0;

  const reason: ReactNode = offline ? (
    <>
      <WifiOff className="eulen-composer-reason-icon" strokeWidth={2} aria-hidden="true" />
      <span dir="auto">{intl.formatMessage({ id: "composer.offline" })}</span>
    </>
  ) : blocked ? (
    <>
      <Info className="eulen-composer-reason-icon" strokeWidth={2} aria-hidden="true" />
      <span dir="auto">{blocked.reason}</span>
    </>
  ) : null;

  const modeLabel = intl.formatMessage({
    id: mode === "steer" ? "composer.mode.steer" : "composer.mode.queue",
  });

  return (
    <div className="eulen-composer-frame">
      {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- dropping files is an accelerator; the attach button is the way every input reaches the picker. */}
      <div
        className="eulen-composer"
        data-dragging={dragging ? "" : undefined}
        data-held={held ? "" : undefined}
        data-reduced-motion={reduced ? "" : undefined}
        onDragEnter={onDragEnter}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
      >
        {scope ? (
          <ChipGroup
            className="eulen-composer-scope"
            aria-label={intl.formatMessage({ id: "composer.scope" })}
          >
            <Chip
              variant="outline"
              leadingIcon={
                scope.kind === "attachment" ? (
                  <Paperclip strokeWidth={2} />
                ) : (
                  <BookOpen strokeWidth={2} />
                )
              }
              onRemove={() => {
                scope.onRemove();
                focusField();
              }}
            >
              {scope.label}
            </Chip>
          </ChipGroup>
        ) : null}
        {attachments && attachments.length > 0 ? (
          <AttachmentList
            className="eulen-composer-attachments"
            items={attachments}
            onRemove={onRemoveAttachment}
            onRetry={onRetryAttachment}
            onEmptied={focusField}
          />
        ) : null}
        {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- a pointer convenience; the textarea it focuses is the keyboard path. */}
        <div
          ref={shell}
          className="eulen-composer-field"
          onMouseDown={(event) => {
            if (event.target === field.current) return;
            event.preventDefault();
            field.current?.focus();
          }}
        >
          <textarea
            {...TYPING_FIELD_PROPS}
            ref={(element) => {
              field.current = element;
              assignRef(ref, element);
            }}
            className="eulen-text-field-control eulen-composer-input"
            value={value}
            onChange={(event) => onValueChange(event.currentTarget.value)}
            onKeyDown={onKeyDown}
            rows={1}
            dir="auto"
            enterKeyHint="send"
            aria-label={label ?? intl.formatMessage({ id: "composer.label" })}
            aria-describedby={joinIds(reason === null ? undefined : reasonId)}
            placeholder={placeholder ?? intl.formatMessage({ id: "composer.placeholder" })}
          />
        </div>
        <div className="eulen-composer-bar">
          {onAttach ? (
            <AttachmentTrigger onFiles={onAttach} accept={accept} disabled={!canAttach} />
          ) : null}
          {offerMode ? (
            <Dropdown>
              <DropdownTrigger
                variant="ghost"
                size="sm"
                className="eulen-composer-mode"
                aria-label={intl.formatMessage(
                  { id: "composer.mode.trigger" },
                  { mode: modeLabel },
                )}
              >
                {modeLabel}
              </DropdownTrigger>
              <DropdownContent align="start" side="top" width="16rem">
                <DropdownRadioGroup
                  label={intl.formatMessage({ id: "composer.mode.label" })}
                  value={mode}
                  onValueChange={(next: SendMode) => onModeChange?.(next)}
                >
                  <DropdownRadioItem value="queue">
                    {intl.formatMessage({ id: "composer.mode.queue" })}
                  </DropdownRadioItem>
                  <DropdownRadioItem value="steer">
                    {intl.formatMessage({ id: "composer.mode.steer" })}
                  </DropdownRadioItem>
                </DropdownRadioGroup>
              </DropdownContent>
            </Dropdown>
          ) : null}
          <span className="eulen-composer-spacer" />
          {showStop ? (
            <IconButton
              variant={stopIsPrimary ? "primary" : "outline"}
              label={intl.formatMessage({ id: "composer.stop" })}
              loading={stopping}
              className="eulen-composer-stop"
              onClick={(event) => {
                event.preventDefault();
                stop();
              }}
            >
              <Square strokeWidth={2.5} fill="currentColor" />
            </IconButton>
          ) : null}
          {stopIsPrimary ? null : (
            <IconButton
              variant="primary"
              label={intl.formatMessage({ id: "composer.send" })}
              className="eulen-composer-send"
              disabled={!canSend}
              focusableWhenDisabled={hasWords && held}
              aria-describedby={joinIds(reason === null ? undefined : reasonId)}
              onClick={send}
            >
              <ArrowUp strokeWidth={2.25} />
            </IconButton>
          )}
        </div>
        {dragging ? (
          <p className="eulen-composer-drop" aria-hidden="true">
            {intl.formatMessage({ id: "composer.drop" })}
          </p>
        ) : null}
      </div>
      {reason === null ? null : (
        <div className="eulen-composer-reason">
          <p id={reasonId} className="eulen-composer-reason-text">
            {reason}
          </p>
          {!offline && blocked?.action ? (
            <div className="eulen-composer-reason-action">{blocked.action}</div>
          ) : null}
        </div>
      )}
    </div>
  );
}
