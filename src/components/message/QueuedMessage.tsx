import { Clock, Pencil, Undo2 } from "lucide-react";
import { useRef, useState } from "react";
import { useIntl } from "react-intl";
import { cue } from "../../lib/sound/sound";
import { IconButton } from "../button";
import { Tooltip } from "../tooltip";
import { MessageEditor } from "./MessageEditor";
import { AuthorLine, type MessageAuthor } from "./MessageParts";

export interface QueuedMessageProps {
  /** The words waiting to be answered (`TurnRequest.content`). */
  content: string;
  /** Its place in this thread's queue, from 1 (`position`). */
  position: number;
  /**
   * When it waits for its author's usage window to have room (auto-resume, `resume_at`): the instant it
   * will start, and whether the reader is its author, whose allowance it waits for.
   */
  resumes?: { at: Date; own: boolean } | undefined;
  /** In a shared thread: who sent it. */
  author?: MessageAuthor | undefined;
  /**
   * Rewords it before it starts (`PATCH /v1/turn-requests/{id}`). Only for its author; without it
   * the message is read-only.
   */
  onReword?: ((content: string) => void) | undefined;
  /**
   * Takes it back before it starts (`DELETE /v1/turn-requests/{id}`): its author, or the thread's
   * creator or the group's owner for another member's (doc 19 §10).
   */
  onWithdraw?: (() => void) | undefined;
  /** The withdrawal was asked for and has not landed yet. */
  withdrawing?: boolean | undefined;
}

/**
 * A message waiting in the thread's queue (components/Message.md, 20-chat.md §5.4): the student's
 * bubble, quieter, with "Waiting" and its place in line in the interface's digits, or, when it waits
 * for its author's allowance, the time it will be sent. Its author can
 * reword it in place or withdraw it; a member's is read-only. There is no "send now": the backend
 * cannot change a waiting message's mode (20-chat.md §11, Q1).
 */
export function QueuedMessage({
  content,
  position,
  resumes,
  author,
  onReword,
  onWithdraw,
  withdrawing = false,
}: QueuedMessageProps) {
  const intl = useIntl();
  const [rewording, setRewording] = useState(false);
  const rewordButton = useRef<HTMLButtonElement>(null);
  const status =
    resumes === undefined
      ? intl.formatMessage({ id: "message.queued.status" }, { position })
      : intl.formatMessage(
          { id: resumes.own ? "message.queued.resumes" : "message.queued.resumes.other" },
          { time: intl.formatDate(resumes.at, { dateStyle: "medium", timeStyle: "short" }) },
        );

  const endReword = () => {
    setRewording(false);
    requestAnimationFrame(() => rewordButton.current?.focus());
  };

  return (
    <div className="eulen-message" data-author="student" data-queued="">
      {author ? <AuthorLine author={author} /> : null}
      {rewording && onReword ? (
        <MessageEditor
          value={content}
          label={intl.formatMessage({ id: "message.queued.editLabel" })}
          submitLabel={intl.formatMessage({ id: "message.queued.save" })}
          onSubmit={(next) => {
            onReword(next);
            endReword();
          }}
          onCancel={endReword}
        />
      ) : (
        <div className="eulen-message-bubble" dir="auto">
          {content}
        </div>
      )}
      <div className="eulen-message-bar">
        <p className="eulen-message-queued">
          <Clock className="eulen-message-queued-icon" strokeWidth={2} aria-hidden="true" />
          <span>{status}</span>
        </p>
        {onReword && !rewording ? (
          <Tooltip label={intl.formatMessage({ id: "message.queued.reword" })}>
            <IconButton
              ref={rewordButton}
              variant="ghost"
              size="xs"
              label={intl.formatMessage({ id: "message.queued.reword" })}
              onClick={() => setRewording(true)}
            >
              <Pencil strokeWidth={2} />
            </IconButton>
          </Tooltip>
        ) : null}
        {onWithdraw && !rewording ? (
          <Tooltip label={intl.formatMessage({ id: "message.queued.withdraw" })}>
            <IconButton
              variant="ghost"
              size="xs"
              label={intl.formatMessage({ id: "message.queued.withdraw" })}
              loading={withdrawing}
              className="eulen-message-withdraw"
              onClick={(event) => {
                // Taking a message back is `close`, subtle (20-chat.md §8).
                event.preventDefault();
                cue("close", { emphasis: "subtle" });
                onWithdraw();
              }}
            >
              <Undo2 strokeWidth={2} />
            </IconButton>
          </Tooltip>
        ) : null}
      </div>
    </div>
  );
}
