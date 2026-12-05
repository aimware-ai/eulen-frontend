import { Check, Copy, Pencil, RefreshCw } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { cue } from "../../lib/sound/sound";
import { IconButton } from "../button";
import { BranchNavigator, type BranchNavigatorProps } from "./BranchNavigator";
import { TurnNotice, type TurnNoticeProps } from "./TurnNotice";
import { TurnStatus } from "./TurnStatus";
import "./message.css";

// ---------- The student's message ----------

export interface UserMessageProps {
  /** The words the student sent. Each line takes its own direction. */
  content: string;
  /** The files it carries, drawn by the caller (an `AttachmentList` without remove buttons). */
  attachments?: ReactNode;
  /** Edits it, which answers it again (eulen-backend `TurnKind` `edit`). Without it, no Edit. */
  onEdit?: (() => void) | undefined;
  /** Its other versions, when an edit made some. */
  branch?: BranchNavigatorProps | undefined;
}

/**
 * The student's own message: their words in a quiet bubble at the inline end, the files it carried,
 * and, under it, Edit and the versions an edit made.
 */
export function UserMessage({ content, attachments, onEdit, branch }: UserMessageProps) {
  const intl = useIntl();
  const showBar = onEdit !== undefined || (branch !== undefined && branch.total > 1);
  return (
    <div className="eulen-message" data-author="student">
      {attachments ? <div className="eulen-message-attachments">{attachments}</div> : null}
      <div className="eulen-message-bubble" dir="auto">
        {content}
      </div>
      {showBar ? (
        <div className="eulen-message-bar">
          {branch ? <BranchNavigator {...branch} /> : null}
          {onEdit ? (
            <IconButton
              variant="ghost"
              size="xs"
              label={intl.formatMessage({ id: "message.edit" })}
              onClick={onEdit}
            >
              <Pencil strokeWidth={2} />
            </IconButton>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

// ---------- Eulen's answer ----------

export interface AssistantMessageProps {
  /** The answer itself: the `<Answer>` renderer (src/features/answer), passed in by the caller. */
  children: ReactNode;
  /** The turn is still preparing or answering. Copy and Answer again wait until it is not. */
  running?: boolean | undefined;
  /** What Eulen is doing while `running`, in the student's terms; no line when absent. */
  status?: string | null | undefined;
  /** How the turn ended, when there is something to say. */
  notice?: TurnNoticeProps | null | undefined;
  /** The answer's text as written, for Copy. Without it, no Copy. */
  copyText?: string | undefined;
  /** Gives another answer to the same message (`TurnKind` `regenerate`). */
  onRegenerate?: (() => void) | undefined;
  /** Its other versions, when it was answered again. */
  branch?: BranchNavigatorProps | undefined;
  /** What sits under the answer once it is there: its sources (`SourceList`). */
  footer?: ReactNode;
}

/** The sound a notice makes when it appears (15-sound.md §4): a failure, or a finish that needs a look. */
function noticeCue(tone: TurnNoticeProps["tone"]) {
  if (tone === "failure") cue("error");
  else if (tone === "info") cue("warning", { emphasis: "subtle" });
  // A stop has already sounded: the Stop button plays `close`.
}

/**
 * Eulen's answer, as a column of reading text: the status line while it prepares and answers, the
 * answer as it arrives, a notice when it ended otherwise than asked, then its sources and actions.
 * It settles with nothing more than the words; finishing plays `ready`, subtle (12-design-system.md
 * §8, "Chat answer completion"), only when it finishes here, never for an answer read again.
 */
export function AssistantMessage({
  children,
  running = false,
  status,
  notice,
  copyText,
  onRegenerate,
  branch,
  footer,
}: AssistantMessageProps) {
  const intl = useIntl();
  const body = useRef<HTMLDivElement>(null);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const copied = copyText !== undefined && copiedText === copyText;

  // The turn's one sound, when it ends here: `ready` for an answer, or its notice's own.
  const wasRunning = useRef(running);
  const noticeKey = notice ? `${notice.tone}\n${notice.message}` : null;
  const shownNotice = useRef(noticeKey);
  useEffect(() => {
    const ended = wasRunning.current && !running;
    const newNotice = noticeKey !== null && noticeKey !== shownNotice.current;
    wasRunning.current = running;
    shownNotice.current = noticeKey;
    if (newNotice && notice) noticeCue(notice.tone);
    else if (ended && !notice) cue("ready", { emphasis: "subtle" });
  }, [running, noticeKey, notice]);

  async function copy() {
    if (copyText === undefined) return;
    try {
      await navigator.clipboard.writeText(copyText);
      setCopiedText(copyText);
      cue("success", { emphasis: "subtle" });
    } catch {
      // Some browsers refuse clipboard access; select the answer so it can be copied by hand.
      const element = body.current;
      const selection = window.getSelection();
      if (element && selection) selection.selectAllChildren(element);
      cue("tap", { emphasis: "subtle" });
    }
  }

  const copyLabel = intl.formatMessage({ id: copied ? "message.copied" : "message.copy" });
  const showBar =
    !running && (copyText !== undefined || onRegenerate !== undefined || (branch?.total ?? 0) > 1);

  return (
    <div className="eulen-message" data-author="eulen" data-running={running ? "" : undefined}>
      {running && status ? <TurnStatus label={status} /> : null}
      <div ref={body} className="eulen-message-answer">
        {children}
      </div>
      {notice ? <TurnNotice {...notice} /> : null}
      {!running && footer ? <div className="eulen-message-footer">{footer}</div> : null}
      {showBar ? (
        <div className="eulen-message-bar">
          {copyText === undefined ? null : (
            <>
              <IconButton
                variant="ghost"
                size="xs"
                label={copyLabel}
                onClick={(event) => {
                  event.preventDefault();
                  void copy();
                }}
              >
                {copied ? <Check strokeWidth={2} /> : <Copy strokeWidth={2} />}
              </IconButton>
              <output className="eulen-visually-hidden">{copied ? copyLabel : null}</output>
            </>
          )}
          {onRegenerate ? (
            <IconButton
              variant="ghost"
              size="xs"
              label={intl.formatMessage({ id: "message.regenerate" })}
              onClick={onRegenerate}
            >
              <RefreshCw strokeWidth={2} />
            </IconButton>
          ) : null}
          {branch ? <BranchNavigator {...branch} /> : null}
        </div>
      ) : null}
    </div>
  );
}
