import {
  Check,
  Copy,
  Download,
  Flag,
  GalleryVerticalEnd,
  Pencil,
  PenLine,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { isolate } from "../../lib/i18n/isolate";
import { cue } from "../../lib/sound/sound";
import { IconButton } from "../button";
import { Dropdown, DropdownContent, DropdownItem, DropdownTrigger } from "../dropdown";
import type { SendMode } from "../composer/SendModeMenu";
import { Tooltip } from "../tooltip";
import { BranchNavigator, type BranchNavigatorProps } from "./BranchNavigator";
import { MessageEditor } from "./MessageEditor";
import {
  AuthorLine,
  type MessageAuthor,
  type MessageReasoning,
  ReasoningDisclosure,
  SkillsLine,
} from "./MessageParts";
import { TurnNotice, type TurnNoticeProps } from "./TurnNotice";
import { type TurnActivity, TurnStatus } from "./TurnStatus";
import "./message.css";

// ---------- The student's message ----------

export interface UserMessageProps {
  /** The words the student sent. Each line takes its own direction. */
  content: string;
  /** The files it carries, drawn by the caller (an `AttachmentList` without remove buttons). */
  attachments?: ReactNode;
  /**
   * Edits it in place, which answers it again on a new branch (`PATCH /v1/messages/{id}`
   * `{ content, mode }`, `TurnKind` `edit`). Called with the new words, trimmed, and the send mode.
   * Without it, no Edit.
   */
  onEdit?: ((content: string, mode: SendMode) => void) | undefined;
  /** An answer of the thread is running: the editor offers After this answer or Now. */
  running?: boolean | undefined;
  /** Its other versions, when an edit made some. */
  branch?: BranchNavigatorProps | undefined;
  /** In a shared thread, at the start of a run of one member's messages: who wrote it. */
  author?: MessageAuthor | undefined;
  /** The skills it carried, by name (`MessageResponse.skills`). */
  skills?: readonly string[] | undefined;
  /**
   * Deletes it with Eulen's answer to it (`DELETE /v1/messages/{id}`), undone from the toast that
   * follows. Without it, no Delete: the student's own message, or any in a thread they moderate.
   */
  onDelete?: (() => void) | undefined;
  /**
   * Reports another student's message in a shared thread to the group's owner (24-study-groups.md
   * §4.6). Without it, no Report: the student's own messages, and private threads.
   */
  onReport?: (() => void) | undefined;
}

/**
 * The student's own message: their words in a quiet bubble at the inline end, the files and skills it
 * carried, and, under it, Edit and the versions an edit made. Edit turns the bubble into a field in
 * place (components/Message.md, 20-chat.md §5.4); Escape or Cancel puts it back and returns focus to
 * Edit.
 */
export function UserMessage({
  content,
  attachments,
  onEdit,
  running = false,
  branch,
  author,
  skills,
  onDelete,
  onReport,
}: UserMessageProps) {
  const intl = useIntl();
  const [editing, setEditing] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const showBar =
    !editing &&
    (onEdit !== undefined ||
      onDelete !== undefined ||
      onReport !== undefined ||
      (branch !== undefined && branch.total > 1));
  const editLabel = intl.formatMessage({ id: "message.edit" });
  const deleteLabel = intl.formatMessage({ id: "message.delete" });
  const reportLabel = intl.formatMessage({ id: "groups.report" });

  const endEdit = () => {
    setEditing(false);
    requestAnimationFrame(() => editButton.current?.focus());
  };

  return (
    <div className="eulen-message" data-author="student" data-editing={editing ? "" : undefined}>
      {author ? <AuthorLine author={author} /> : null}
      {attachments ? <div className="eulen-message-attachments">{attachments}</div> : null}
      {editing && onEdit ? (
        <MessageEditor
          value={content}
          label={intl.formatMessage({ id: "message.editor.label" })}
          submitLabel={intl.formatMessage({ id: "message.editor.send" })}
          running={running}
          onSubmit={(next, mode) => {
            onEdit(next, mode);
            // The editor leaves; focus goes back to Edit rather than to the page (WCAG 2.4.3).
            endEdit();
          }}
          onCancel={endEdit}
        />
      ) : (
        <div className="eulen-message-bubble" dir="auto">
          {content}
        </div>
      )}
      {skills && skills.length > 0 && !editing ? <SkillsLine skills={skills} chips /> : null}
      {showBar ? (
        <div className="eulen-message-bar">
          {branch ? <BranchNavigator {...branch} /> : null}
          {onEdit ? (
            <Tooltip label={editLabel}>
              <IconButton
                ref={editButton}
                variant="ghost"
                size="xs"
                label={editLabel}
                onClick={() => setEditing(true)}
              >
                <Pencil strokeWidth={2} />
              </IconButton>
            </Tooltip>
          ) : null}
          {onDelete ? (
            <Tooltip label={deleteLabel}>
              <IconButton variant="ghost" size="xs" label={deleteLabel} onClick={onDelete}>
                <Trash2 strokeWidth={2} />
              </IconButton>
            </Tooltip>
          ) : null}
          {onReport ? (
            <Tooltip label={reportLabel}>
              <IconButton variant="ghost" size="xs" label={reportLabel} onClick={onReport}>
                <Flag strokeWidth={2} />
              </IconButton>
            </Tooltip>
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
  /** Which of the character's states the status line shows beside its words (`TurnStatus`). */
  activity?: TurnActivity | undefined;
  /** How the turn ended, when there is something to say. */
  notice?: TurnNoticeProps | null | undefined;
  /** The answer's text as written, for Copy. Without it, no Copy. */
  copyText?: string | undefined;
  /**
   * Whether the answer helped: an `AnswerFeedback`, after Copy among the actions once the answer has
   * finished (20-chat.md §18). Its form takes the actions' whole width below them.
   */
  feedback?: ReactNode;
  /** Gives another answer to the same message (`TurnKind` `regenerate`). */
  onRegenerate?: (() => void) | undefined;
  /** Its other versions, when it was answered again. */
  branch?: BranchNavigatorProps | undefined;
  /** What sits under the answer once it is there: its sources (`SourceList`). */
  footer?: ReactNode;
  /** Eulen's thinking, for the turn's author only; absent when there is none. */
  reasoning?: MessageReasoning | null | undefined;
  /**
   * What comes before the answer itself: a Deep research report's run, with its steps folded
   * (components/ResearchTrail.md). Drawn the same while the report is revealed and once it is stored,
   * so the hand-over between the two never moves the words.
   */
  lead?: ReactNode;
  /** The skills it followed, by name (`MessageResponse.skills`, the stream's `skills` event). */
  skills?: readonly string[] | undefined;
  /** In a shared thread: whose turn it answered, named above it. */
  answeredFor?: MessageAuthor | undefined;
  /** What follows the answer once it is there: a deep research suggestion (`ResearchSuggestion`). */
  after?: ReactNode;
  /**
   * Exports it as a file, for a report (`MessageResponse.report`): Word or PDF, from a menu. Without it,
   * no Export: an ordinary answer stays in the conversation (20-chat.md C16).
   */
  onExport?: ((format: "docx" | "pdf") => void) | undefined;
  /** Its file is being made: the button turns and the formats wait. */
  exporting?: boolean | undefined;
  /**
   * Makes flashcards from it (28-flashcards-architecture.md §11): for a finished answer the student
   * can read. Without it, no button.
   */
  onMakeCards?: (() => void) | undefined;
  /** Keeps it as a Writer document (32-writer.md §4.7), for a finished answer. Without it, no button. */
  onSave?: (() => void) | undefined;
  /** It is being kept: the button turns and takes no second press, so one press makes one document. */
  saving?: boolean | undefined;
}

/** Export's menu: the two files a report is made as. Its button turns while one is being made. */
function ExportMenu({
  onExport,
  exporting,
}: {
  onExport: (format: "docx" | "pdf") => void;
  exporting: boolean;
}) {
  const intl = useIntl();
  const label = intl.formatMessage({ id: exporting ? "message.exporting" : "message.export" });
  // Said when the file is being made. How it ends is said by what ends it: the browser's download, or
  // the screen's failure toast, so this never claims a file that did not arrive.
  const said = exporting ? label : null;
  return (
    <>
      <Dropdown>
        <Tooltip label={label}>
          {/* The button family's loading state: its spinner, busy, focus kept and presses ignored. */}
          <DropdownTrigger
            render={
              <IconButton variant="ghost" size="xs" label={label} loading={exporting}>
                <Download strokeWidth={2} />
              </IconButton>
            }
          >
            {null}
          </DropdownTrigger>
        </Tooltip>
        <DropdownContent align="start" width="14rem">
          <DropdownItem onClick={() => onExport("docx")}>
            {intl.formatMessage({ id: "message.export.docx" })}
          </DropdownItem>
          <DropdownItem onClick={() => onExport("pdf")}>
            {intl.formatMessage({ id: "message.export.pdf" })}
          </DropdownItem>
        </DropdownContent>
      </Dropdown>
      <output className="eulen-visually-hidden">{said}</output>
    </>
  );
}

/** The sound a notice makes when it appears (15-sound.md §4): a failure, or a finish that needs a look. */
function noticeCue(tone: TurnNoticeProps["tone"]) {
  if (tone === "failure") cue("error");
  else if (tone === "info") cue("warning", { emphasis: "subtle" });
  // A stop has already sounded: the Stop button plays `close`.
}

/**
 * Eulen's answer, as a column of reading text: whose turn it answered (in a shared thread), its
 * thinking behind a disclosure, the status line while it prepares and answers, the answer as it
 * arrives, a notice when it ended otherwise than asked, then its skills, sources and actions. It
 * settles with nothing more than the words; finishing plays `ready`, subtle (12-design-system.md §8,
 * "Chat answer completion"), only when it finishes here, never for an answer read again.
 */
export function AssistantMessage({
  children,
  running = false,
  status,
  activity,
  notice,
  copyText,
  feedback,
  onRegenerate,
  branch,
  footer,
  reasoning,
  lead,
  skills,
  answeredFor,
  after,
  onExport,
  exporting = false,
  onMakeCards,
  onSave,
  saving = false,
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
  const regenerateLabel = intl.formatMessage({ id: "message.regenerate" });
  const saveLabel = intl.formatMessage({ id: saving ? "message.savingToWriter" : "message.save" });
  const makeCardsLabel = intl.formatMessage({ id: "message.makeCards" });
  const showBar =
    !running &&
    (copyText !== undefined ||
      feedback !== undefined ||
      onRegenerate !== undefined ||
      onExport !== undefined ||
      onMakeCards !== undefined ||
      onSave !== undefined ||
      (branch?.total ?? 0) > 1);

  return (
    <div className="eulen-message" data-author="eulen" data-running={running ? "" : undefined}>
      {answeredFor ? (
        <p className="eulen-message-for" dir="auto">
          {answeredFor.you
            ? intl.formatMessage({ id: "message.answeredForYou" })
            : intl.formatMessage(
                { id: "message.answeredFor" },
                // Isolated, so a name in the other direction cannot reorder the words around it.
                { name: isolate(answeredFor.name) },
              )}
        </p>
      ) : null}
      {lead === undefined || lead === null ? null : (
        <div className="eulen-message-lead">{lead}</div>
      )}
      {reasoning && reasoning.text !== "" ? <ReasoningDisclosure reasoning={reasoning} /> : null}
      {running && status ? <TurnStatus label={status} character={activity} /> : null}
      <div ref={body} className="eulen-message-answer">
        {children}
      </div>
      {notice ? <TurnNotice {...notice} /> : null}
      {!running && skills && skills.length > 0 ? <SkillsLine skills={skills} /> : null}
      {!running && footer ? <div className="eulen-message-footer">{footer}</div> : null}
      {showBar ? (
        <div className="eulen-message-bar">
          {copyText === undefined ? null : (
            <>
              <Tooltip label={copyLabel}>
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
              </Tooltip>
              <output className="eulen-visually-hidden">{copied ? copyLabel : null}</output>
            </>
          )}
          {feedback}
          {onMakeCards ? (
            <Tooltip label={makeCardsLabel}>
              <IconButton variant="ghost" size="xs" label={makeCardsLabel} onClick={onMakeCards}>
                <GalleryVerticalEnd strokeWidth={2} />
              </IconButton>
            </Tooltip>
          ) : null}
          {onSave ? (
            <Tooltip label={saveLabel}>
              <IconButton
                variant="ghost"
                size="xs"
                label={saveLabel}
                loading={saving}
                onClick={onSave}
              >
                <PenLine strokeWidth={2} />
              </IconButton>
            </Tooltip>
          ) : null}
          {onRegenerate ? (
            <Tooltip label={regenerateLabel}>
              <IconButton variant="ghost" size="xs" label={regenerateLabel} onClick={onRegenerate}>
                <RefreshCw strokeWidth={2} />
              </IconButton>
            </Tooltip>
          ) : null}
          {onExport ? <ExportMenu onExport={onExport} exporting={exporting} /> : null}
          {branch ? <BranchNavigator {...branch} /> : null}
        </div>
      ) : null}
      {after}
    </div>
  );
}
