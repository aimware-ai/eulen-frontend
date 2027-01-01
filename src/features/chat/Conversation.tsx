import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { GalleryVerticalEnd } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useIntl } from "react-intl";
import {
  AnswerFeedback,
  type FeedbackRating,
  type FeedbackReason,
} from "../../components/answer-feedback";
import { AttachmentList, type AttachmentItem } from "../../components/attachment";
import { Button } from "../../components/button";
import { FollowUps } from "../../components/follow-ups";
import {
  AssistantMessage,
  MemoryReferences,
  type MessageAuthor,
  QueuedMessage,
  type TurnActivity,
  type TurnNoticeProps,
  UserMessage,
} from "../../components/message";
import { MessageList } from "../../components/message-list";
import { ResearchSuggestion, ResearchTrailPlaceholder } from "../../components/run-status";
import { SourceList } from "../../components/source";
import { toast } from "../../components/toast/toast";
import { useApiClient } from "../../lib/api";
import { isolate } from "../../lib/i18n/isolate";
import { useOnline } from "../../lib/network/online";
import type { MessageId } from "../../lib/i18n/messages";
import { Answer } from "../answer";
import { reasonWords } from "../attachments";
import {
  endedRunsKey,
  endedSessionsKey,
  isFinished,
  type LiveTurn,
  type Message,
  type MessageAttachment,
  type SentAttachment,
  type ThreadDetail,
  turnNotice,
  useAnswerSignals,
  useConversation,
  useAnswerFeedback,
  useDeleteMessage,
  useLiveTurns,
  useRestoreMessage,
  useRewordTurn,
  useWithdrawTurn,
} from "../conversation";
import { useExportsInWorkspace } from "../exports";
import { cue } from "../../lib/sound/sound";
import { PersonAvatar } from "../people/PersonAvatar";
import { useMe } from "../preferences/usePreferences";
import { cancelCouncil, type CouncilSession, isActive as isCouncilActive } from "../council/api";
import { useFollowedSessions } from "../council/follow-store";
import { cancelResearch, isActive, type ResearchRun } from "../research/api";
import { useFollowedRuns } from "../research/follow-store";
import { skillNames, useSkillLibrary } from "../skills";
import type { Member, StudyGroup } from "../study-groups/api";
import { ReportModal } from "../study-groups/ReportModal";
import { useRouterAnchor } from "./anchor";
import { failureToast, inToast } from "./failures";
import { useComposerAsk, useComposerField } from "./focus";
import {
  type ChatItem,
  conversationItems,
  jobsShown,
  questionToRetry,
  shownRuns,
  turnsOfExchange,
} from "./items";
import { useMissedOffer } from "./missed";
import { useOpenSource } from "./Workspace";

/**
 * Why an answer did not help, by eulen-backend `FeedbackReason`, in the order offered. A reason the
 * backend adds later is kept on a stored rating and shown as nothing until it is listed here.
 */
const FEEDBACK_REASONS = [
  ["incorrect", "answerFeedback.reason.incorrect"],
  ["not_what_i_asked", "answerFeedback.reason.notWhatIAsked"],
  ["hard_to_follow", "answerFeedback.reason.hardToFollow"],
  ["sources_dont_support", "answerFeedback.reason.sourcesDontSupport"],
  ["too_long", "answerFeedback.reason.tooLong"],
  ["unsafe", "answerFeedback.reason.unsafe"],
] as const satisfies readonly (readonly [string, MessageId])[];

/**
 * The chip of a file a sent message carries: its name, size and how its reading ended. The student's
 * own ready PDF opens in the reader (35-reader.md §4.3); another member's file in a shared
 * conversation is only named, as the backend reads it to its owner alone.
 */
function storedAttachment(
  attachment: MessageAttachment,
  words: (reason: string | null) => string,
  own: boolean,
) {
  const status: AttachmentItem["status"] =
    attachment.ingest_status === "ready"
      ? "ready"
      : attachment.ingest_status === "failed"
        ? "failed"
        : "processing";
  return {
    id: attachment.id,
    name: attachment.filename,
    size: attachment.bytes,
    mime: attachment.mime,
    status,
    ...(status === "failed" ? { error: words(attachment.error_reason) } : {}),
    ...(own && status === "ready" && attachment.mime === "application/pdf"
      ? { href: `/read/attachment/${encodeURIComponent(attachment.id)}` }
      : {}),
  } satisfies AttachmentItem;
}

/** A file sent with a live turn: being read while the turn says so, then ready. */
function sentAttachment(attachment: SentAttachment, pending: boolean): AttachmentItem {
  return {
    id: attachment.id,
    name: attachment.filename,
    size: attachment.bytes,
    mime: attachment.mime,
    status: pending ? "processing" : "ready",
  };
}

/**
 * A Deep research run's own parts (20-chat.md §20), loaded only when a thread shows a run or a report
 * of one: the trail, its stream and its words never weigh on a conversation without them.
 */
const ResearchRunItem = lazy(async () => ({
  default: (await import("../research/ResearchRun")).ResearchRunItem,
}));
const MissedReview = lazy(() => import("../cards/MissedReview"));
const ResearchFollower = lazy(async () => ({
  default: (await import("../research/ResearchRun")).ResearchFollower,
}));
const ReportTrail = lazy(async () => ({
  default: (await import("../research/ResearchRun")).ReportTrail,
}));

/**
 * A Council session's own parts (20-chat.md §21, D40), loaded only when a thread shows a session or an
 * answer of one, as Deep research's are.
 */
const CouncilRunItem = lazy(async () => ({
  default: (await import("../council/CouncilRun")).CouncilRunItem,
}));
const CouncilFollower = lazy(async () => ({
  default: (await import("../council/CouncilRun")).CouncilFollower,
}));
const CouncilAnswerTrail = lazy(async () => ({
  default: (await import("../council/CouncilRun")).CouncilAnswerTrail,
}));

/** What a live answer is doing, in the student's terms (doc 19 §11, "the words the engine does not give"). */
function statusOf(turn: LiveTurn): MessageId | null {
  switch (turn.phase) {
    case "submitting":
      return "chat.status.sending";
    case "preparing":
      if (turn.attachmentsPending !== null && turn.attachmentsPending > 0)
        return "chat.status.files";
      if (turn.passageCount !== null) return "chat.status.sources";
      return "chat.status.preparing";
    default:
      return null;
  }
}

/**
 * The character's state beside a status line (17-character.md §4): reading the student's files or
 * finding sources is work under way; sending and preparing, before anything is read, is thinking.
 */
function activityOf(status: MessageId): TurnActivity {
  return status === "chat.status.files" || status === "chat.status.sources"
    ? "working"
    : "thinking";
}

export interface ConversationProps {
  threadId: string;
  detail: ThreadDetail;
  /** The branch shown, or null for the thread's present. */
  branch: string | null;
  /** The thread's study group, for a shared thread: its members name who wrote what. */
  group: StudyGroup | null;
  members: readonly Member[];
  /** Opens Deep research's confirmation for a question (the in-thread suggestion's "Go deeper"). */
  onGoDeeper: (question: string) => void;
  /** The message to open at instead of the latest (`?at=`, where a search found it), or null. */
  openAt?: string | null;
}

/**
 * One thread's conversation (20-chat.md §5.4): the messages along the path shown, the answer being
 * written, the messages waiting their turn, and Deep research runs, in a feed that follows a growing
 * answer and keeps the reader's place.
 */
export function Conversation({
  threadId,
  detail,
  branch,
  group,
  members,
  onGoDeeper,
  openAt = null,
}: ConversationProps) {
  const intl = useIntl();
  const navigate = useNavigate();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const conversation = useConversation();
  const turns = useLiveTurns(threadId);
  const signals = useAnswerSignals();
  const renderLink = useRouterAnchor();
  const reword = useRewordTurn();
  const withdraw = useWithdrawTurn();
  const deleteMessage = useDeleteMessage();
  const feedback = useAnswerFeedback(threadId);
  const online = useOnline();
  const restoreMessage = useRestoreMessage();
  const exports = useExportsInWorkspace();
  const field = useComposerField();
  const askRef = useComposerAsk();
  const me = useMe().data;
  const library = useSkillLibrary();
  const names = useMemo(() => skillNames(library.data), [library.data]);
  const openSource = useOpenSource();
  const ended = useQuery<ResearchRun[]>({
    queryKey: endedRunsKey(threadId),
    queryFn: () => [],
    staleTime: Number.POSITIVE_INFINITY,
    initialData: [],
  });
  const endedSessions = useQuery<CouncilSession[]>({
    queryKey: endedSessionsKey(threadId),
    queryFn: () => [],
    staleTime: Number.POSITIVE_INFINITY,
    initialData: [],
  });
  /** For each live edit, the message it changed (the items hide that version and what followed it). */
  const [edits, setEdits] = useState<ReadonlyMap<string, string>>(new Map());
  /** The message being reported to the group's owner (24-study-groups.md §4.6), or null. */
  const [reporting, setReporting] = useState<string | null>(null);
  /** Suggestions of deeper research the student closed, by the answer they came with. */
  const [declined, setDeclined] = useState<ReadonlySet<string>>(new Set());
  const [saving, setSaving] = useState<ReadonlySet<string>>(new Set());
  const [cancelling, setCancelling] = useState<ReadonlySet<string>>(new Set());
  /** Whether each run's steps, and each answer's sources, are shown, as the student left them: a row can be
   * drawn again. By the run's or the message's id. */
  const [shownParts, setShownParts] = useState<ReadonlyMap<string, boolean>>(new Map());
  const keepShown = (runId: string) => (open: boolean) =>
    setShownParts((all) => new Map(all).set(runId, open));
  const missed = useMissedOffer(detail);
  const [reviewing, setReviewing] = useState(false);
  const followedRuns = useFollowedRuns();
  const followedSessions = useFollowedSessions();

  const shared = detail.thread.study_group_id !== null;

  const mayManageQueue =
    me !== undefined &&
    (detail.thread.creator_user_id === me.id || (group !== null && group.owner_user_id === me.id));

  // A reader in a shared thread they did not start writes nothing, so follow-ups are not offered to
  // them; ChatScreen shows no composer for the same reader (24-study-groups.md G11).
  const readOnly =
    group !== null &&
    me !== undefined &&
    detail.thread.creator_user_id !== me.id &&
    group.role === "reader";

  /** The thread's long jobs, each in its place or handed over to its stored answer (items.ts). */
  const jobs = useMemo(
    () =>
      jobsShown({
        messages: detail.messages,
        runs: shownRuns(detail.research_runs, ended.data),
        sessions: shownRuns(detail.council_sessions, endedSessions.data),
        followedRuns,
        followedSessions,
      }),
    [detail, ended.data, endedSessions.data, followedRuns, followedSessions],
  );
  /** The student's own runs shown here: followed live, trail and report (20-chat.md §20). */
  // Only a run still working is begun to be followed; one already followed here goes on being followed
  // until it hands over or the conversation is left (T12). A run that ended before is shown as it
  // ended, without reading its trail or its stream again.
  const ownRuns = useMemo(
    () =>
      me === undefined
        ? []
        : jobs.runs.filter(
            (run) =>
              (run.user_id === null || run.user_id === me.id) &&
              (isActive(run.status) || followedRuns[run.id] !== undefined),
          ),
    [jobs, me, followedRuns],
  );

  /** The student's own sessions shown here: followed live, trail and answer (20-chat.md §21). */
  const ownSessions = useMemo(
    () =>
      me === undefined
        ? []
        : jobs.sessions.filter(
            (session) =>
              (session.user_id === null || session.user_id === me.id) &&
              (isCouncilActive(session.status) || followedSessions[session.id] !== undefined),
          ),
    [jobs, me, followedSessions],
  );

  const items = useMemo(
    () =>
      conversationItems({
        messages: detail.messages,
        turns,
        running: detail.turns.running,
        queue: detail.turns.queue,
        runs: jobs.runs,
        sessions: jobs.sessions,
        edits,
        revealing: jobs.revealing,
      }),
    [detail, turns, jobs, edits],
  );

  const nameOf = useCallback(
    (ids: readonly string[]) => ids.map((id) => names.get(id) ?? id),
    [names],
  );

  /** Who wrote it, in a shared thread, at the start of a run of one member's messages (A1). */
  const authorOf = (userId: string | null): MessageAuthor | undefined => {
    if (!shared || userId === null) return undefined;
    if (me !== undefined && userId === me.id) return { name: "", you: true };
    const member = members.find((each) => each.user_id === userId);
    return {
      name: member?.display_name ?? intl.formatMessage({ id: "person.unnamed" }),
      ...(member === undefined
        ? {}
        : { avatar: <PersonAvatar person={member} showPresence={false} size="xs" /> }),
    };
  };
  const userOf = (item: ChatItem): string | null => {
    switch (item.kind) {
      case "message":
        return item.message.role === "user" ? item.message.author_user_id : null;
      case "live-user":
        return item.turn.authorId ?? me?.id ?? null;
      case "queued":
        return item.request.author_user_id;
      default:
        return null;
    }
  };

  const showBranch = (messageId: string | null) => {
    if (messageId === null) return;
    void navigate({
      to: "/chat/$threadId",
      params: { threadId },
      search: { branch: messageId },
    });
  };

  /**
   * Edits and new answers made while an older version is shown, by key. Each makes a new version that
   * becomes the thread's present (doc 19 §12, gap 1), which the version shown does not hold: once it
   * has finished, the thread's present is shown, where it is.
   */
  const toPresentRef = useRef(new Set<string>());
  useEffect(() => {
    for (const turn of turns) {
      if (!toPresentRef.current.has(turn.key) || !isFinished(turn.phase)) continue;
      toPresentRef.current.delete(turn.key);
      void navigate({ to: "/chat/$threadId", params: { threadId }, replace: true });
    }
  }, [turns, navigate, threadId]);
  const fromVersionShown = (key: string) => {
    if (branch !== null) toPresentRef.current.add(key);
  };

  const running = detail.turns.running !== null || turns.some((turn) => !isFinished(turn.phase));

  const noticeOf = (turn: LiveTurn, retry: (() => void) | undefined): TurnNoticeProps | null => {
    const notice = turnNotice(turn, intl);
    if (notice === null) {
      if (turn.phase !== "stopped" || turn.stoppedBy === null) return null;
      // Stopped by someone: named, so a member's stop is not a mystery (doc 19 §10).
      const by =
        me !== undefined && turn.stoppedBy === me.id
          ? intl.formatMessage({ id: "chat.stopped.you" })
          : intl.formatMessage(
              { id: "chat.stopped.by" },
              {
                name: isolate(
                  members.find((member) => member.user_id === turn.stoppedBy)?.display_name ??
                    intl.formatMessage({ id: "person.unnamed" }),
                ),
              },
            );
      return { tone: "stopped", message: by, onDismiss: () => conversation.dismiss(turn.key) };
    }
    return {
      tone: turn.phase === "failed" ? "failure" : "info",
      message: notice.message,
      reference: notice.reference,
      ...(retry === undefined ? {} : { onRetry: retry }),
      onDismiss: () => conversation.dismiss(turn.key),
    };
  };

  /** The student's own message the answer answers, for Answer again. */
  const parentOf = (message: Message) =>
    detail.messages.find((each) => each.id === message.parent_message_id);

  /**
   * Deletes a student's message with Eulen's answer to it, at once, with Undo in the toast (founder
   * decision 2026-12-07; `CLAUDE.md` §4.3 prefers undo to confirmation).
   */
  const deleteExchange = (messageId: string) => {
    const id = `delete-${messageId}`;
    // A turn kept beside the exchange for its notice goes with it, or it would draw the deleted words
    // again on its own once the thread no longer lists them (items.ts, `turnsOfExchange`).
    for (const turn of turnsOfExchange(detail.messages, turns, messageId)) {
      conversation.dismiss(turn.key);
    }
    // Deleting removes the row that holds focus: focus moves to what takes its place, or the composer,
    // never to the page (WCAG 2.4.3; as archiving does in the thread list).
    const row =
      document.activeElement instanceof HTMLElement
        ? document.activeElement.closest<HTMLElement>("[data-message-index]")
        : null;
    if (row !== null) {
      const index = Number(row.dataset["messageIndex"]);
      const feed = row.closest<HTMLElement>('[role="feed"]');
      // Moved once the deleted row has left the page: a frame can come before the list redraws, and
      // focus given then would go to the row being removed and be lost with it.
      const moveFocus = (frames: number) =>
        requestAnimationFrame(() => {
          if (row.isConnected && frames < 30) {
            moveFocus(frames + 1);
            return;
          }
          const rows = feed?.querySelectorAll<HTMLElement>("[data-message-index]") ?? [];
          const next =
            feed?.querySelector<HTMLElement>(`[data-message-index="${index}"]`) ??
            (rows.length > 0 ? rows[rows.length - 1] : undefined);
          if (next !== undefined && next !== row && next.isConnected) next.focus();
          else field.current?.focus();
        });
      moveFocus(0);
    }
    const undo = (): void => {
      inToast(id, restoreMessage.mutateAsync({ threadId, messageId }), {
        pending: intl.formatMessage({ id: "chat.delete.restoring" }),
        success: intl.formatMessage({ id: "chat.delete.restored" }),
        failure: (error) =>
          failureToast(
            error,
            intl,
            intl.formatMessage({ id: "chat.delete.restoreFailed" }),
            undo,
            id,
          ),
      });
    };
    deleteMessage.mutateAsync({ threadId, messageId }).then(
      () => {
        cue("close", { emphasis: "subtle" });
        toast({
          id,
          title: intl.formatMessage({ id: "chat.deleted" }),
          action: { label: intl.formatMessage({ id: "chat.undo" }), onAction: undo },
        });
      },
      (error: unknown) =>
        toast(
          failureToast(
            error,
            intl,
            intl.formatMessage({ id: "chat.delete.failed" }),
            () => deleteExchange(messageId),
            id,
          ),
        ),
    );
  };

  const regenerate = (userMessageId: string, live: LiveTurn | null) => {
    if (live !== null) conversation.dismiss(live.key);
    fromVersionShown(conversation.regenerate(threadId, userMessageId));
  };

  /**
   * What the answer's stream suggested, under it: deeper research (kept after the turn hands over to
   * the thread, `useAnswerSignals`).
   */
  const suggestionsFor = (answerId: string, question: string | undefined, mine: boolean) => {
    // Suggested by the backend on the asker's plan: shown to the asker alone.
    const suggested =
      mine &&
      (signals[answerId]?.deepResearchSuggested === true ||
        turns.some((each) => each.messageId === answerId && each.deepResearchSuggested));
    return suggested && !declined.has(answerId) && question !== undefined ? (
      <ResearchSuggestion
        onAccept={() => onGoDeeper(question)}
        onDismiss={() => setDeclined((all) => new Set(all).add(answerId))}
      />
    ) : null;
  };

  /** The reasons an unhelpful answer can be given, in the backend's identifiers (20-chat.md §18). */
  const feedbackReasons: FeedbackReason[] = FEEDBACK_REASONS.map(([id, words]) => ({
    id,
    label: intl.formatMessage({ id: words }),
  }));

  /** Keeps an answer as a Writer document; its toast opens it. One press makes one document. */
  const saveToWriter = (messageId: string): void => {
    const toastId = `writer-save-${messageId}`;
    setSaving((all) => new Set(all).add(messageId));
    import("../writer/saveAnswer")
      .then(({ saveAnswer }) => saveAnswer(client, queryClient, messageId))
      .then(
        (saved) =>
          toast({
            id: toastId,
            status: "success",
            title: intl.formatMessage(
              { id: "message.savedToWriter" },
              { title: isolate(saved.title) },
            ),
            action: {
              label: intl.formatMessage({ id: "message.savedToWriter.open" }),
              onAction: () =>
                void navigate({ to: "/writer/$documentId", params: { documentId: saved.id } }),
            },
          }),
        (error: unknown) =>
          toast(
            failureToast(
              error,
              intl,
              intl.formatMessage({ id: "message.saveToWriter.failed" }),
              () => saveToWriter(messageId),
              toastId,
            ),
          ),
      )
      .finally(() =>
        setSaving((all) => {
          const rest = new Set(all);
          rest.delete(messageId);
          return rest;
        }),
      );
  };

  /** Rates an answer at once; when saving fails, the rating before comes back and the toast says so. */
  const rate = (message: Message, rating: FeedbackRating | null) => {
    const input =
      rating === null ? null : { rating, reasons: [] as string[], note: null as string | null };
    feedback.mutateAsync({ messageId: message.id, input }).catch((error: unknown) => {
      toast(
        failureToast(error, intl, intl.formatMessage({ id: "answerFeedback.failed" }), () =>
          rate(message, rating),
        ),
      );
    });
  };

  /** Sends why an answer did not help: a rejection keeps the form open, with what was written. */
  const explain = (message: Message, details: { reasons: string[]; note: string | null }) =>
    feedback
      .mutateAsync({
        messageId: message.id,
        input: { rating: "not_helpful", reasons: details.reasons, note: details.note },
      })
      .catch((error: unknown) => {
        toast(
          failureToast(
            error,
            intl,
            intl.formatMessage({ id: "answerFeedback.detailsFailed" }),
            null,
          ),
        );
        throw error;
      });

  /** Going over what they missed, offered under the newest answer of a conversation they study in. */
  const missedFor = (index: number) =>
    index !== items.length - 1 || running || !missed.suggested ? null : (
      <Button
        variant="ghost"
        size="sm"
        leadingIcon={<GalleryVerticalEnd strokeWidth={2} />}
        disabled={!online}
        onClick={() => setReviewing(true)}
      >
        {intl.formatMessage({ id: "threadMenu.reviewMissed" })}
      </Button>
    );

  /** Follow-up questions go under the newest answer only, once nothing is running. */
  const followUpsFor = (message: Message, index: number) =>
    index !== items.length - 1 || running || readOnly || message.follow_ups.length === 0 ? null : (
      <FollowUps
        questions={message.follow_ups}
        disabled={!online}
        onAsk={(question) => {
          askRef.current?.(question);
          requestAnimationFrame(() => field.current?.focus());
        }}
      />
    );

  const renderItem = (item: ChatItem, index: number) => {
    const previous = index > 0 ? items[index - 1] : undefined;
    const author = userOf(item);
    const startsRun = previous === undefined || userOf(previous) !== author;
    const authorLine = startsRun ? authorOf(author) : undefined;

    switch (item.kind) {
      case "message": {
        const { message } = item;
        const branchNav =
          message.branch_total > 1
            ? {
                position: message.branch_position,
                total: message.branch_total,
                ...(message.branch_previous_id === null
                  ? {}
                  : { onPrevious: () => showBranch(message.branch_previous_id) }),
                ...(message.branch_next_id === null
                  ? {}
                  : { onNext: () => showBranch(message.branch_next_id) }),
              }
            : undefined;
        if (message.role === "user") {
          const mine = me !== undefined && message.author_user_id === me.id;
          return (
            <UserMessage
              content={message.content}
              attachments={
                message.attachments.length === 0 ? undefined : (
                  <AttachmentList
                    items={message.attachments.map((attachment) =>
                      storedAttachment(attachment, (reason) => reasonWords(reason, intl), mine),
                    )}
                    renderLink={renderLink}
                  />
                )
              }
              onEdit={
                mine
                  ? (content, mode) => {
                      const key = conversation.edit(threadId, message.id, content, mode);
                      setEdits((all) => new Map(all).set(key, message.id));
                      fromVersionShown(key);
                    }
                  : undefined
              }
              running={running}
              branch={branchNav}
              author={authorLine}
              skills={message.skills.length === 0 ? undefined : nameOf(message.skills)}
              // Its author, or whoever moderates the thread; not while an answer runs, which the
              // backend would refuse to hide mid-turn.
              onDelete={
                (mine || mayManageQueue) && !running ? () => deleteExchange(message.id) : undefined
              }
              // Another student's words in a shared thread, for the group's owner to judge.
              onReport={
                shared && group !== null && !mine ? () => setReporting(message.id) : undefined
              }
            />
          );
        }
        const parent = parentOf(message);
        const live = item.notice;
        const mayRegenerate =
          parent !== undefined && me !== undefined && parent.author_user_id === me.id;
        const citations = message.citations;
        return (
          <AssistantMessage
            copyText={message.content}
            feedback={
              message.content.trim() === "" ? undefined : (
                <AnswerFeedback
                  value={message.feedback}
                  reasons={feedbackReasons}
                  onRate={(rating) => rate(message, rating)}
                  onDetails={(details) => explain(message, details)}
                />
              )
            }
            onRegenerate={mayRegenerate ? () => regenerate(parent.id, live) : undefined}
            branch={branchNav}
            notice={
              live === null
                ? null
                : noticeOf(live, mayRegenerate ? () => regenerate(parent.id, live) : undefined)
            }
            reasoning={
              message.reasoning_content === null ? null : { text: message.reasoning_content }
            }
            lead={
              message.council_session_id !== null ? (
                <Suspense
                  fallback={
                    <ResearchTrailPlaceholder kind="council" question={message.council_question} />
                  }
                >
                  <CouncilAnswerTrail
                    sessionId={message.council_session_id}
                    question={message.council_question}
                    expanded={shownParts.get(message.council_session_id)}
                    onExpandedChange={keepShown(message.council_session_id)}
                  />
                </Suspense>
              ) : message.research_run_id === null ? undefined : (
                <Suspense fallback={<ResearchTrailPlaceholder question={message.research_query} />}>
                  <ReportTrail
                    runId={message.research_run_id}
                    question={message.research_query}
                    expanded={shownParts.get(message.research_run_id)}
                    onExpandedChange={keepShown(message.research_run_id)}
                  />
                </Suspense>
              )
            }
            skills={message.skills.length === 0 ? undefined : nameOf(message.skills)}
            answeredFor={
              shared && parent !== undefined ? authorOf(parent.author_user_id) : undefined
            }
            footer={
              citations.length === 0 && message.memories.length === 0 ? undefined : (
                <>
                  {citations.length === 0 ? null : (
                    <SourceList
                      sources={citations.map((citation, position) => ({
                        id: citation.id,
                        label: intl.formatNumber(position + 1),
                        title: citation.document_title,
                        page: citation.page,
                        quote: citation.quote,
                        retracted: citation.source_retracted,
                      }))}
                      onOpen={openSource}
                      expanded={shownParts.get(message.id) ?? false}
                      onExpandedChange={keepShown(message.id)}
                    />
                  )}
                  <MemoryReferences
                    facts={message.memories}
                    manageHref="/settings#memory"
                    renderLink={renderLink}
                  />
                </>
              )
            }
            after={
              <>
                {suggestionsFor(message.id, parent?.content, mayRegenerate)}
                {followUpsFor(message, index)}
                {missedFor(index)}
              </>
            }
            // A finished answer with words to make cards from (28-flashcards-architecture.md §11).
            onMakeCards={
              message.content.trim() === ""
                ? undefined
                : () =>
                    void navigate({
                      to: "/cards/new",
                      search: { from: "message", id: message.id },
                    })
            }
            onSave={message.content.trim() === "" ? undefined : () => saveToWriter(message.id)}
            saving={saving.has(message.id)}
            {...(message.report === null
              ? {}
              : {
                  onExport: (format: "docx" | "pdf") =>
                    exports.start({ kind: "message", id: message.id }, format),
                  exporting: exports.pending.has(message.id),
                })}
          >
            <Answer
              content={message.content}
              citations={citations}
              citationMarkers={message.citation_markers}
              diagrams={message.diagrams}
              onOpenSource={openSource}
            />
          </AssistantMessage>
        );
      }
      case "live-user": {
        const { turn } = item;
        return (
          <UserMessage
            content={turn.content}
            attachments={
              turn.attachments.length === 0 ? undefined : (
                <AttachmentList
                  items={turn.attachments.map((attachment) =>
                    sentAttachment(attachment, (turn.attachmentsPending ?? 0) > 0),
                  )}
                />
              )
            }
            author={authorLine}
            skills={turn.skills.length === 0 ? undefined : nameOf(turn.skills)}
          />
        );
      }
      case "live-answer": {
        const { turn } = item;
        const finished = isFinished(turn.phase);
        const status = statusOf(turn);
        const question = questionToRetry(turn, {
          messages: detail.messages,
          me: me?.id ?? null,
          turns,
          running: detail.turns.running,
          queue: detail.turns.queue,
        });
        const retry =
          turn.phase !== "failed"
            ? undefined
            : question !== null
              ? () => regenerate(question, turn)
              : turn.content.trim() !== ""
                ? () => {
                    conversation.dismiss(turn.key);
                    // The same message again, with the files it carried.
                    conversation.send(
                      threadId,
                      {
                        content: turn.content,
                        ...(turn.attachments.length > 0
                          ? { attachment_ids: turn.attachments.map((file) => file.id) }
                          : {}),
                        ...(branch === null ? {} : { through_message_id: branch }),
                      },
                      turn.attachments,
                    );
                  }
                : undefined;
        return (
          <AssistantMessage
            running={!finished}
            status={status === null ? null : intl.formatMessage({ id: status })}
            activity={status === null ? undefined : activityOf(status)}
            notice={finished ? noticeOf(turn, retry) : null}
            reasoning={
              turn.reasoning === ""
                ? null
                : { text: turn.reasoning, streaming: !finished && turn.phase !== "answering" }
            }
            skills={turn.skills.length === 0 ? undefined : nameOf(turn.skills)}
            answeredFor={shared ? authorOf(turn.authorId ?? me?.id ?? null) : undefined}
            copyText={finished && turn.text !== "" ? turn.text : undefined}
          >
            <Answer content={turn.text} streaming={!finished} diagrams={turn.diagrams} />
          </AssistantMessage>
        );
      }
      case "queued": {
        const { request } = item;
        const mine = me !== undefined && request.author_user_id === me.id;
        const followed = turns.find((turn) => turn.requestId === request.id);
        // The live stream's word on when it starts is the newer one, while it is followed.
        const resumeAt = followed?.phase === "waiting" ? followed.resumeAt : request.resume_at;
        return (
          <QueuedMessage
            content={request.content}
            position={request.position ?? 1}
            resumes={resumeAt === null ? undefined : { at: new Date(resumeAt), own: mine }}
            author={authorLine}
            onReword={
              mine
                ? (content) =>
                    reword.mutate(
                      { requestId: request.id, content },
                      {
                        onError: (error) =>
                          toast(
                            failureToast(
                              error,
                              intl,
                              intl.formatMessage({ id: "chat.reword.failed" }),
                              null,
                              `reword-${request.id}`,
                            ),
                          ),
                      },
                    )
                : undefined
            }
            onWithdraw={
              mine || mayManageQueue
                ? () => {
                    const done =
                      followed === undefined
                        ? withdraw.mutateAsync(request)
                        : conversation.stop(followed.key);
                    done.catch((error: unknown) =>
                      toast(
                        failureToast(
                          error,
                          intl,
                          intl.formatMessage({ id: "chat.withdraw.failed" }),
                          null,
                          `withdraw-${request.id}`,
                        ),
                      ),
                    );
                  }
                : undefined
            }
            withdrawing={
              followed?.stopRequested === true ||
              (withdraw.isPending && withdraw.variables.id === request.id)
            }
          />
        );
      }
      case "run": {
        const { run } = item;
        const own = me !== undefined && (run.user_id === null || run.user_id === me.id);
        const active = run.status === "queued" || run.status === "running";
        return (
          <Suspense fallback={null}>
            <ResearchRunItem
              run={run}
              own={own}
              cancelling={run.cancel_requested || cancelling.has(run.id)}
              away={typeof document !== "undefined" && document.visibilityState === "hidden"}
              expanded={shownParts.get(run.id)}
              onExpandedChange={keepShown(run.id)}
              onCancel={
                own && active
                  ? () => {
                      setCancelling((all) => new Set(all).add(run.id));
                      cancelResearch(client, run.id).catch((error: unknown) => {
                        setCancelling((all) => {
                          const next = new Set(all);
                          next.delete(run.id);
                          return next;
                        });
                        toast(
                          failureToast(
                            error,
                            intl,
                            intl.formatMessage({ id: "chat.research.cancelFailed" }),
                            null,
                            `research-${run.id}`,
                          ),
                        );
                      });
                    }
                  : undefined
              }
            />
          </Suspense>
        );
      }
      case "council": {
        const { session } = item;
        const own = me !== undefined && (session.user_id === null || session.user_id === me.id);
        const active = isCouncilActive(session.status);
        return (
          <Suspense fallback={null}>
            <CouncilRunItem
              session={session}
              own={own}
              askedBy={own ? undefined : authorOf(session.user_id)?.name}
              cancelling={session.cancel_requested || cancelling.has(session.id)}
              away={typeof document !== "undefined" && document.visibilityState === "hidden"}
              expanded={shownParts.get(session.id)}
              onExpandedChange={keepShown(session.id)}
              onCancel={
                own && active
                  ? () => {
                      setCancelling((all) => new Set(all).add(session.id));
                      cancelCouncil(client, session.id).catch((error: unknown) => {
                        setCancelling((all) => {
                          const next = new Set(all);
                          next.delete(session.id);
                          return next;
                        });
                        toast(
                          failureToast(
                            error,
                            intl,
                            intl.formatMessage({ id: "chat.council.cancelFailed" }),
                            null,
                            `council-${session.id}`,
                          ),
                        );
                      });
                    }
                  : undefined
              }
            />
          </Suspense>
        );
      }
      default: {
        const unhandled: never = item;
        return unhandled;
      }
    }
  };

  // Said once, when an answer this tab followed has finished (MessageList.md, "Announcement").
  const lastDone = turns.findLast((turn) => turn.phase === "done" && turn.messageId !== null);
  const announcement =
    lastDone === undefined ? undefined : intl.formatMessage({ id: "chat.announce.ready" });

  return (
    <>
      {reviewing && missed.newest !== null ? (
        <Suspense fallback={null}>
          <MissedReview
            threadId={threadId}
            newest={missed.newest}
            onClose={() => setReviewing(false)}
          />
        </Suspense>
      ) : null}
      {ownRuns.length === 0 ? null : (
        <Suspense fallback={null}>
          <ResearchFollower runs={ownRuns} />
        </Suspense>
      )}
      {ownSessions.length === 0 ? null : (
        <Suspense fallback={null}>
          <CouncilFollower sessions={ownSessions} />
        </Suspense>
      )}
      <MessageList
        // A new branch or thread is a new conversation: it opens at its latest message.
        key={`${threadId}:${branch ?? ""}`}
        items={items}
        getKey={(item) => item.key}
        renderItem={renderItem}
        getItemLabel={(item) => {
          if (item.kind === "run") return intl.formatMessage({ id: "run.research" });
          if (item.kind === "council") return intl.formatMessage({ id: "run.council" });
          if (
            item.kind === "live-answer" ||
            (item.kind === "message" && item.message.role === "assistant")
          ) {
            return intl.formatMessage({ id: "message.answer" });
          }
          const author = userOf(item);
          if (!shared || author === null || (me !== undefined && author === me.id)) {
            return intl.formatMessage({ id: "message.mine" });
          }
          return intl.formatMessage(
            { id: "chat.item.member" },
            { name: authorOf(author)?.name ?? intl.formatMessage({ id: "person.unnamed" }) },
          );
        }}
        announcement={announcement}
        openAt={openAt ?? undefined}
      />
      {group === null ? null : (
        <ReportModal groupId={group.id} messageId={reporting} onClose={() => setReporting(null)} />
      )}
    </>
  );
}
