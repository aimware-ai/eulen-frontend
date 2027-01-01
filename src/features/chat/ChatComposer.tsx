import { useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import {
  lazy,
  type ReactNode,
  Suspense,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from "react";
import { useIntl } from "react-intl";
import type { AttachmentItem } from "../../components/attachment";
import { Banner } from "../../components/banner";
import { Button } from "../../components/button";
import {
  Composer,
  type ComposerBlock,
  type ComposerMenu,
  type ComposerSkill,
  type ComposerSuggestion,
} from "../../components/composer";
import type { SkillCategory, ThinkingLevel } from "../../components/composer-controls";
import { toast } from "../../components/toast/toast";
import { UsageHint, type UsagePool } from "../../components/usage-hint";
import { WorkspaceDock } from "../../components/workspace-frame";
import { RequestKey, useApiClient } from "../../lib/api";
import { useSession } from "../../lib/auth";
import { isolate } from "../../lib/i18n/isolate";
import type { MessageId } from "../../lib/i18n/messages";
import { useOnline } from "../../lib/network/online";
import { waitUntil } from "../../lib/wait-until";
import {
  type Attachment,
  failureWords,
  isRetryableReason,
  pickerAccept,
  reasonWords,
  useAttachmentCapabilities,
  useAttachmentStatuses,
} from "../attachments";
import { useCapabilities, useUsage } from "../capabilities";
import {
  decimalGreater,
  requestCheckAgain,
  setReturnNotice,
  takeRestoredBlock,
  useBusyUntilShown,
  useConfirmation,
  usePendingPurchase,
  useReturnNotice,
} from "../billing/state";
import {
  endedUnsent,
  isFinished,
  type LiveTurn,
  type SentAttachment,
  type ThreadDetail,
  threadKey,
  type TurnInput,
  turnNotice,
  useConversation,
  useCreateThread,
  useFileThread,
  useLiveTurns,
  useSubmissionFate,
} from "../conversation";
import {
  type Draft,
  type DraftScope,
  type DraftSource,
  type DraftAttachment,
  EMPTY_DRAFT,
  leftAfter,
  NEW_DRAFT,
  typedSince,
  useDraft,
  useDraftActions,
  useDraftsStore,
  useUploads,
  useWaitingSends,
  withQuestion,
  withRefused,
} from "../drafts";
import { ME_KEY, useMe } from "../preferences/usePreferences";
import { useSetAccountPreference, useSetReasoningDefault } from "../preferences";
import { detailKey as councilKey, startCouncil } from "../council/api";
import { conveneCouncil, conveneState } from "./convene";
import { courseOfRun, type MadeThread, type OpenThread, threadForRun } from "./run-thread";
import { startResearch } from "../research/api";
import { PICKER_RESULTS, SCOPE_RESULTS, type ScopeItem, useLibraryScope } from "../library/scope";
import { useDocumentScope } from "../writer/scope";
import { courseLabel, languageOf, nameIn } from "../courses/api";
import { useCourse, useCourseSearch, useMyCourses, useSettledQuery } from "../courses/queries";
import { usesCourses } from "../preferences/profile";
import type { NewChatSearch } from "./routing";
import { useSkillLibrary, useSkillMatch } from "../skills";
import { failureToast } from "./failures";
import { useComposerAsk, useComposerField } from "./focus";
import { resetTime } from "./limits";
import { StudiesLine } from "./StudiesLine";
import { UnverifiedBanner } from "./UnverifiedBanner";

const ComposerCapabilities = lazy(async () => ({
  default: (await import("./ComposerCapabilities")).ComposerCapabilities,
}));
// The same chunk: Skills and Sources sit at the bar's other end, beside Send (20-chat.md §5.5).
const ComposerChoices = lazy(async () => ({
  default: (await import("./ComposerCapabilities")).ComposerChoices,
}));

/** What the next message is sent with: a plain message, Deep research or Council (20-chat.md §19). */
type SendWith = "message" | "research" | "council";

/** The refusals that stop sending until a limit resets: the Composer's block (20-chat.md §5.6). */
const LIMITS: ReadonlySet<string> = new Set([
  "window_exhausted",
  "free_allowance_exhausted",
  "cost_ceiling_reached",
]);

/**
 * The limits the composer states from the allowance alone, wherever the student writes next
 * (`usage.message_block`): a spent window always, Idle's used allowance in all but two narrow cases
 * (purchased credits, or Idle's cost limit, that cover the least an answer needs but not the turn's
 * thinking level). The cost ceiling is left out because it turns on that level as a rule.
 */
const SAID_BY_THE_ALLOWANCE: ReadonlySet<string> = new Set([
  "window_exhausted",
  "free_allowance_exhausted",
]);

/** A submission refused with none of it sent, kept so its words can be put back. */
interface Refusal {
  code: string | null;
  message: string;
  /** When the limit resets, for a limit; null when the backend did not say. */
  resetAt: Date | null;
  /** The pool that ran out, for a limit. */
  pool: UsagePool | null;
  /** When it was refused: an allowance read after this says whether the limit has lifted. */
  at: number;
  /** The draft it was refused from: said there only, unless it is a limit, which is the account's. */
  draftKey: string;
  /** Whether the backend offers extra credits for it (`overage_available`, eulen-backend §18.7). */
  overage: boolean;
  /**
   * The extra credits held when this block was handed back after a trip to the payment page; the block
   * lifts once the backend reports more (21-plans-usage-billing-architecture.md §8.3, §9.4).
   */
  overageBaseline: string | null;
}

/** The words for buying extra credits while the follower confirms them (doc 21 §9.3). */
const CREDIT_WORDS: Readonly<Record<string, MessageId>> = {
  confirming: "billing.confirming.credits",
  slow: "billing.slow.credits",
  unconfirmed: "billing.unconfirmed.credits",
  offline: "billing.offline",
  failing: "billing.failing",
  failed: "billing.failed",
};

/** How a Writer document's row is told apart from a file's in the `@` list. */
const DOCUMENT_ROW = "document:";

/** How a Library item's row is told apart from a file's in the `@` list. */
const LIBRARY_ROW = "library:";

/** The most sources one message can be narrowed to (eulen-backend `MAX_SCOPE_IDS`; more is `422`). */
const MAX_SCOPE_IDS = 50;

/**
 * Adds a source to what the message is narrowed to. A source of another kind starts a new choice: a
 * message is narrowed to sources of one kind. Past the limit, nothing more is added.
 */
function withSource(
  scope: DraftScope | null,
  kind: "attachment" | "library_item" | "document",
  source: DraftSource,
): DraftScope {
  if (scope === null || scope.kind !== kind) return { kind, items: [source] };
  if (scope.items.some((item) => item.id === source.id)) return scope;
  if (scope.items.length >= MAX_SCOPE_IDS) return scope;
  return { kind, items: [...scope.items, source] };
}

/** A course chosen in the Sources panel or by a course page, as the draft keeps it. */
function courseScope(option: { id: string; label: string }): DraftScope {
  return { kind: "course", items: [{ id: option.id, label: option.label }] };
}

/** Takes one source away; with none left, the message is scoped automatically again. */
function withoutSource(scope: DraftScope | null, id: string): DraftScope | null {
  if (scope === null || scope.kind === "course_context") return scope;
  if (scope.kind === "course") return scope.items[0].id === id ? null : scope;
  const items = scope.items.filter((item) => item.id !== id);
  return items.length === 0 ? null : { kind: scope.kind, items };
}

/** What an item is, as the `@` list and the Sources panel name it: its kind, or a retracted paper. */
function scopeKindWords({ kind, retracted }: ScopeItem): MessageId {
  if (retracted) return "source.retracted";
  if (kind === "upload") return "library.scope.kind.upload";
  if (kind === "pinned_passage") return "library.scope.kind.passage";
  return "library.scope.kind.reference";
}

/** The block handed back after buying extra credits, as this composer's refusal, or null. */
function restoredRefusal(draftKey: string): Refusal | null {
  const restored = takeRestoredBlock(draftKey);
  if (restored === null) return null;
  const reset = restored.resetAt === null ? null : new Date(restored.resetAt);
  return {
    code: restored.code,
    message: restored.message,
    resetAt: reset !== null && !Number.isNaN(reset.getTime()) ? reset : null,
    pool: restored.pool,
    at: Date.now(),
    draftKey,
    overage: true,
    overageBaseline: restored.overageCredits,
  };
}

/** Where a draft's file stands, as its chip shows it. */
function attachmentItem(
  attachment: DraftAttachment,
  server: Attachment | undefined,
  canRetry: boolean,
  words: { failure: typeof failureWords; reason: typeof reasonWords },
  intl: ReturnType<typeof useIntl>,
): AttachmentItem {
  const base = {
    id: attachment.localId,
    name: attachment.name,
    size: attachment.size,
    mime: attachment.mime,
  };
  switch (attachment.stage) {
    case "hashing":
    case "opening":
      return { ...base, status: "pending" };
    case "uploading":
      return { ...base, status: "uploading", progress: attachment.progress };
    case "failed":
      return {
        ...base,
        status: "failed",
        error: attachment.failure === null ? undefined : words.failure(attachment.failure, intl),
        retryable: canRetry,
      };
    case "uploaded":
      if (server?.ingest_status === "ready") return { ...base, status: "ready" };
      if (server?.ingest_status === "failed") {
        return {
          ...base,
          status: "failed",
          error: words.reason(server.error_reason, intl),
          retryable: canRetry && isRetryableReason(server.error_reason),
        };
      }
      return { ...base, status: "processing" };
    default: {
      const unhandled: never = attachment.stage;
      return unhandled;
    }
  }
}

export interface ChatComposerProps {
  /** The open thread, or null on the new chat (its first message creates the thread). */
  threadId: string | null;
  detail: ThreadDetail | undefined;
  /** The branch shown: a message sent continues it (W5). */
  branch: string | null;
  /** Deep research's confirmation, opened here or by an answer's suggestion (with its question). */
  research: { open: boolean; question: string | null };
  onResearchChange: (research: { open: boolean; question: string | null }) => void;
}

/**
 * The composer at the conversation's foot (20-chat.md §5.5, 19-workspace-architecture.md §7, §9): the
 * draft of the thread on screen, its files on their way, the capabilities beside it, and every refusal
 * in place, with the student's words kept.
 */
export function ChatComposer({
  threadId,
  detail,
  branch,
  research,
  onResearchChange,
}: ChatComposerProps) {
  const intl = useIntl();
  const t = (id: MessageId, values?: Record<string, string | number>) =>
    intl.formatMessage({ id }, values);
  const navigate = useNavigate();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const field = useComposerField();
  const online = useOnline();
  const conversation = useConversation();
  const createThread = useCreateThread();
  const fileThread = useFileThread();
  const store = useDraftsStore();
  const actions = useDraftActions();
  const uploads = useUploads();
  const meQuery = useMe();
  const me = meQuery.data;
  const capabilities = useCapabilities().data;
  const usageQuery = useUsage();
  const usage = usageQuery.data;
  const registry = useAttachmentCapabilities().data;
  const session = useSession();
  const pending = usePendingPurchase(session.status === "signed_in" ? session.userId : "");
  const confirmation = useConfirmation();
  const returnNotice = useReturnNotice();
  const [leaving, setLeaving] = useBusyUntilShown();
  const library = useSkillLibrary().data;
  const setReasoning = useSetReasoningDefault();
  const setCouncilReasoning = useSetAccountPreference("council_reasoning_default");

  const draftKey = threadId ?? NEW_DRAFT;
  const draft = useDraft(draftKey);
  const update = (change: (draft: Draft) => Draft) => actions.update(draftKey, change);
  const turns = useLiveTurns(threadId ?? "");
  const statuses = useAttachmentStatuses(
    draft.attachments.flatMap((attachment) =>
      attachment.stage === "uploaded" && attachment.serverId !== null ? [attachment.serverId] : [],
    ),
  );

  // ---------- Refusals: the words come back, and why is said beside them (doc 19 §7) ----------

  // Back from buying extra credits, the composer mounts afresh (the payment page was a full page load
  // away) and starts from the block the student left, exactly as it was (doc 21 §8.3).
  const [refusal, setRefusal] = useState<Refusal | null>(() => restoredRefusal(draftKey));

  /** The draft this composer shows, or null once it is gone: where a refusal can be said. */
  const shownKeyRef = useRef<string | null>(draftKey);
  useEffect(() => {
    shownKeyRef.current = draftKey;
    return () => {
      shownKeyRef.current = null;
    };
  }, [draftKey]);

  /**
   * A send the backend refused before accepting it (or could not be reached for), or accepted to wait
   * behind a running answer and refused when its turn came (`endedUnsent`): `putBack` returns
   * its words to the composer, and why is said beside it.
   *
   * A message that waited can be refused when the composer that sent it does not show its
   * conversation: the student is in another one, or has left Chat since, which ends that composer
   * even if they come back. A limit the allowance states is said wherever they write next, so those
   * words still go back. Any other reason could be said only by that composer, so the turn keeps its
   * words and its notice in the conversation instead.
   */
  const onEnded =
    (key: string, putBack: (draft: Draft, turn: LiveTurn) => Draft) => (turn: LiveTurn) => {
      const unsent = endedUnsent(turn);
      // Its end is known here, so a page loaded again has nothing to ask about it. One that only lost
      // its connection while it waited is still the backend's to start or refuse: it stays remembered.
      const stillWaits = turn.phase === "failed" && turn.generationId === null && !unsent;
      if (turn.requestId !== null && !stillWaits) actions.forgetWaiting(turn.requestId);
      if (!unsent) return;
      const refusedFor = turn.failure?.code ?? null;
      const away = turn.requestId !== null && shownKeyRef.current !== key;
      if (away && (refusedFor === null || !SAID_BY_THE_ALLOWANCE.has(refusedFor))) return;
      actions.update(key, (current) => putBack(current, turn));
      const details = turn.failure?.details ?? null;
      const reset =
        typeof details?.["reset_at"] === "string" ? new Date(details["reset_at"]) : null;
      const pool = details?.["pool"];
      setReturnNotice(null);
      setRefusal({
        code: turn.failure?.code ?? null,
        message: turnNotice(turn, intl)?.message ?? t("conversation.error.generic"),
        resetAt: reset !== null && !Number.isNaN(reset.getTime()) ? reset : null,
        pool: pool === "web_search" || pool === "general" ? pool : null,
        at: Date.now(),
        draftKey: key,
        overage: details?.["overage_available"] === true,
        overageBaseline: null,
      });
      if (turn.failure?.code === "email_unverified") {
        void queryClient.invalidateQueries({ queryKey: ME_KEY });
      }
      conversation.dismiss(turn.key);
    };

  /**
   * A message accepted to wait is remembered with the tab's drafts, so that a page loaded again while
   * it waits still puts it back if it is refused when its turn comes.
   */
  const onWaits = (key: string, taken: Draft | null) => (turn: LiveTurn) => {
    if (turn.requestId !== null) actions.keepWaiting(turn.requestId, key, taken);
  };

  // The page was loaded again while a message of this conversation waited: nothing here follows it, so
  // once the thread no longer lists it as waiting, its record says what became of it. Refused before it
  // started, its words go back as they would have (as reworded, if they were); started or taken back,
  // it is forgotten. A read that fails is made again when the thread next changes.
  const waitingSends = useWaitingSends(draftKey);
  const submissionFate = useSubmissionFate();
  const asking = useRef(new Set<string>());
  const recover = useEffectEvent(async (requestId: string) => {
    const fate = await submissionFate(requestId)
      .catch(() => "waiting" as const)
      .finally(() => asking.current.delete(requestId));
    const kept = store.getState().waiting[requestId];
    if (fate === "waiting" || kept === undefined) return;
    if (fate === null) {
      actions.forgetWaiting(requestId);
      return;
    }
    // Why is said by the composer showing its conversation: it waits until this one shows it again.
    if (shownKeyRef.current !== kept.key) return;
    const { draft: taken } = kept;
    const putBack = (current: Draft, turn: LiveTurn) =>
      taken === null
        ? withQuestion(current, turn.content)
        : withRefused(current, { ...taken, text: turn.content });
    if (LIMITS.has(fate.failure?.code ?? "")) {
      // A limit met when it was refused, which may be long before this read (a plan bought since): the
      // composer does not say it from the record. The allowance, read again now, states it where it
      // still stands, and sending says any it does not state.
      actions.forgetWaiting(requestId);
      actions.update(kept.key, (current) => putBack(current, fate));
      void usageQuery.refetch();
      return;
    }
    onEnded(kept.key, putBack)(fate);
  });
  useEffect(() => {
    if (detail === undefined) return;
    for (const requestId of waitingSends) {
      if (asking.current.has(requestId)) continue;
      if (turns.some((turn) => turn.requestId === requestId)) continue;
      if (detail.turns.queue.some((waiting) => waiting.id === requestId)) continue;
      asking.current.add(requestId);
      void recover(requestId);
    }
  }, [waitingSends, detail, turns]);

  // A limit lifts at its reset; one whose reset the backend did not give lifts once the allowance,
  // read after the refusal, says there is some again. A block the student bought credits for lifts once
  // the backend reports them.
  useEffect(() => {
    if (refusal?.resetAt == null) return undefined;
    return waitUntil(refusal.resetAt, () => setRefusal(null));
  }, [refusal]);
  const lifted =
    (refusal !== null &&
      refusal.resetAt === null &&
      refusal.pool !== null &&
      usage !== undefined &&
      usageQuery.dataUpdatedAt > refusal.at &&
      Number(usage[refusal.pool].fraction_remaining) > 0) ||
    (refusal?.overageBaseline != null &&
      usage !== undefined &&
      decimalGreater(usage.overage_credits, refusal.overageBaseline));
  const shownRefusal =
    lifted ||
    refusal === null ||
    (refusal.draftKey !== draftKey && (refusal.code === null || !LIMITS.has(refusal.code)))
      ? null
      : refusal;

  // What stops a message sent now is said before it is written, from the allowance as last read; its
  // reset passing reads the allowance again rather than leaving a limit on screen that has lifted.
  const [passed, setPassed] = useState<string | null>(null);
  const block = usage?.message_block ?? null;
  const blockEnds = block?.reset_at ?? null;
  const refetchUsage = usageQuery.refetch;
  useEffect(() => {
    if (blockEnds === null) return undefined;
    return waitUntil(new Date(blockEnds), () => {
      setPassed(blockEnds);
      void refetchUsage();
    });
  }, [blockEnds, refetchUsage]);
  const standing = block === null || (blockEnds !== null && blockEnds === passed) ? null : block;
  /** When a message sent now is answered, where it is accepted and waits for its limit to reset. */
  const answeredAt =
    standing?.waits === true && standing.reset_at !== null ? new Date(standing.reset_at) : null;
  const barrier: Refusal | null =
    shownRefusal ??
    (standing === null || standing.waits
      ? null
      : {
          code: standing.code,
          message: standing.message ?? t("conversation.error.generic"),
          resetAt: standing.reset_at === null ? null : new Date(standing.reset_at),
          pool: null,
          at: usageQuery.dataUpdatedAt,
          draftKey,
          overage: standing.overage_available,
          overageBaseline: null,
        });

  // ---------- Running turns ----------

  const running =
    (detail?.turns.running ?? null) !== null ||
    turns.some((turn) => !isFinished(turn.phase) && turn.phase !== "waiting");
  const ownRunning: LiveTurn | undefined = turns.find(
    (turn) =>
      !isFinished(turn.phase) &&
      turn.phase !== "waiting" &&
      (turn.authorId === null || (me !== undefined && turn.authorId === me.id)),
  );

  // ---------- Sending ----------

  /** A send under way: a second Enter or press before it has taken the draft does nothing. */
  const sendingRef = useRef(false);

  const send = async () => {
    if (sendingRef.current) return;
    sendingRef.current = true;
    try {
      await sendOnce();
    } finally {
      sendingRef.current = false;
    }
  };

  const sendOnce = async () => {
    const taken = store.getState().drafts[draftKey] ?? EMPTY_DRAFT;
    const content = taken.text.trim();
    if (content === "") return;
    // Deep research asks first, naming its cost; Start in that dialog sends the draft (startRun).
    if (sendWith === "research") {
      onResearchChange({ open: true, question: null });
      return;
    }
    if (sendWith === "council") {
      await convene(content, taken);
      return;
    }
    setRefusal(null);
    let id = threadId;
    if (id === null) {
      try {
        id = (await createThread.mutateAsync(null)).id;
      } catch (error) {
        toast(failureToast(error, intl, t("chat.send.failed"), () => void send(), "send-new"));
        return;
      }
      // The draft moves with its thread before the address changes: refused, it is still there.
      actions.move(NEW_DRAFT, id);
    }
    const ready = taken.attachments.filter(
      (attachment) => attachment.stage === "uploaded" && attachment.serverId !== null,
    );
    const skills = Object.values(taken.skills).filter(
      (skill): skill is string => typeof skill === "string",
    );
    // The branch shown is continued: the backend attaches the message at that branch's newest message.
    const through = branch ?? undefined;
    const input: TurnInput = {
      content,
      ...(ready.length > 0
        ? { attachment_ids: ready.map((attachment) => attachment.serverId ?? "") }
        : {}),
      ...(taken.scope === null
        ? {}
        : { scope: { kind: taken.scope.kind, ids: taken.scope.items.map((item) => item.id) } }),
      ...(skills.length > 0 ? { skills } : {}),
      ...(running ? { mode: taken.mode } : {}),
      ...(through === undefined ? {} : { through_message_id: through }),
    };
    const sent: SentAttachment[] = ready.map((attachment) => ({
      id: attachment.serverId ?? attachment.localId,
      filename: attachment.name,
      mime: attachment.mime,
      bytes: attachment.size,
    }));
    for (const attachment of taken.attachments) uploads.forget(attachment.localId);
    // What was added while its thread was being made stays, for the next message.
    actions.update(id, (current) => leftAfter(current, taken));
    conversation.send(
      id,
      input,
      sent,
      // A message reworded while it waited comes back as it was reworded.
      onEnded(id, (current, turn) =>
        withRefused(current, turn.requestId === null ? taken : { ...taken, text: turn.content }),
      ),
      onWaits(id, taken),
    );
    if (threadId === null) {
      // The new chat becomes its thread, without a step Back would return to (doc 19 §3).
      void navigate({ to: "/chat/$threadId", params: { threadId: id }, replace: true });
    }
  };

  // ---------- Deep research ----------

  /** The conversation on screen, as a run started in it sees it; null on the new chat. */
  const openThread: OpenThread | null =
    threadId === null
      ? null
      : {
          id: threadId,
          course: detail?.thread.course_id ?? null,
          own:
            detail !== undefined &&
            detail.thread.study_group_id === null &&
            me !== undefined &&
            detail.thread.creator_user_id === me.id,
        };
  const runSteps = {
    createThread: (course: string | null) => createThread.mutateAsync(course),
    fileThread: (id: string, course: string | null) =>
      fileThread.mutateAsync({ threadId: id, course }),
  };
  /** The skills a run can follow: those for working through a conversation are for messages alone. */
  const runSkills = (skills: Draft["skills"]): string[] =>
    Object.entries(skills).flatMap(([category, skill]) =>
      typeof skill === "string" &&
      library?.categories.find((each) => each.id === category)?.chat_only !== true
        ? [skill]
        : [],
    );

  /** A thread made for a run on the new chat that then failed to start: Try again uses it. */
  const researchThread = useRef<MadeThread>({ made: null });
  const researchKey = useRef(new RequestKey());

  const startRun = async () => {
    // The answer's own question from "Go deeper", or the draft a send with Deep research on carried.
    const question = research.question ?? store.getState().drafts[draftKey]?.text.trim() ?? "";
    if (question === "") {
      // Nothing to research: the dialog closes and the field is where the question goes.
      onResearchChange({ open: false, question: null });
      requestAnimationFrame(() => field.current?.focus());
      return;
    }
    const chosen = runSkills(draft.skills);
    const course = courseOfRun(draft.scope, openThread);
    const key = researchKey.current.for(JSON.stringify([threadId, question, chosen, course]));
    try {
      const id = await threadForRun(researchThread.current, runSteps, openThread, course);
      const run = await startResearch(client, id, { query: question, skills: chosen }, key);
      researchKey.current.done();
      researchThread.current = { made: null };
      // The new chat's draft moves to its thread only once the run has started: refused, the words
      // stay on screen in the new chat, where Start again finds them.
      if (threadId === null) actions.move(NEW_DRAFT, id);
      queryClient.setQueriesData<ThreadDetail>({ queryKey: threadKey(id) }, (current) =>
        current === undefined || current.research_runs.some((each) => each.id === run.id)
          ? current
          : { ...current, research_runs: [...current.research_runs, run] },
      );
      void queryClient.invalidateQueries({ queryKey: threadKey(id) });
      // Files and sources stay for the next message: the run reads neither (they were said to stay).
      if (research.question === null) {
        actions.update(id, (current) => ({ ...current, text: "" }));
        setSendWith({ key: id, value: "message" });
      }
      onResearchChange({ open: false, question: null });
      if (threadId === null) {
        void navigate({ to: "/chat/$threadId", params: { threadId: id }, replace: true });
      }
    } catch (error) {
      researchKey.current.failed(error);
      toast(failureToast(error, intl, t("chat.research.failed"), null, "research-start"));
      throw error;
    }
  };

  // ---------- What the next message is sent with ----------

  // Chosen before or after the question is written, for the draft on screen until it is sent or turned
  // off; it is the composer's, not the draft's, so a reload starts with a plain message.
  const [sendWithState, setSendWith] = useState<{ key: string; value: SendWith }>({
    key: draftKey,
    value: "message",
  });
  const researchState =
    capabilities?.capabilities.deep_research === "none" ? "locked" : "available";
  const councilState = capabilities?.capabilities.council === true ? "available" : "locked";
  const chosenWith = sendWithState.key === draftKey ? sendWithState.value : "message";
  // A capability the plan no longer has is not used, even if it was on.
  const sendWith: SendWith =
    (chosenWith === "research" && researchState === "locked") ||
    (chosenWith === "council" && councilState === "locked")
      ? "message"
      : chosenWith;

  /** Its key and any thread made for it, kept across Try again (`convene.ts`). */
  const [councilAsk] = useState(conveneState);
  const [convening, setConvening] = useState(false);

  /**
   * Convenes Council on the draft, in this conversation (D40, 20-chat.md §21): the session belongs to
   * the thread, which shows its deliberation and then its answer; the student stays here. A new chat
   * gets its thread first, filed under the course chosen for it. Files and other sources stay for the
   * next message: Council reads neither.
   */
  const convene = async (question: string, taken: Draft) => {
    const skills = runSkills(taken.skills);
    setConvening(true);
    try {
      await conveneCouncil(
        councilAsk,
        {
          ...runSteps,
          start: (id, input, key) => startCouncil(client, id, input, key),
          onStarted: (id, convened, newChat) => {
            // The new chat's draft moves to its thread only once the session has started: refused,
            // the words stay on screen in the new chat, where Try again finds them.
            if (newChat) actions.move(NEW_DRAFT, id);
            actions.update(id, (current) => ({
              ...current,
              text: typedSince(current.text, taken.text),
            }));
            setSendWith({ key: id, value: "message" });
            queryClient.setQueriesData<ThreadDetail>({ queryKey: threadKey(id) }, (current) =>
              current === undefined ||
              current.council_sessions.some((each) => each.id === convened.id)
                ? current
                : { ...current, council_sessions: [...current.council_sessions, convened] },
            );
            // The thread's list never carries the question (it is the student's alone): their card
            // reads it from the session's own read, seeded here so it never blanks meanwhile.
            queryClient.setQueryData(councilKey(convened.id), { ...convened, takes: [] });
            void queryClient.invalidateQueries({ queryKey: threadKey(id) });
            if (newChat) {
              void navigate({ to: "/chat/$threadId", params: { threadId: id }, replace: true });
            }
          },
        },
        openThread,
        { question, skills },
        courseOfRun(taken.scope, openThread),
      );
    } catch (error) {
      // Try again asks for exactly what failed, whatever the composer holds by then.
      toast(
        failureToast(
          error,
          intl,
          t("chat.council.failed"),
          () => void convene(question, taken),
          "council-start",
        ),
      );
    } finally {
      setConvening(false);
    }
  };

  // ---------- Capabilities beside the field ----------

  const levels = useMemo<ThinkingLevel[]>(() => {
    if (capabilities === undefined) return [];
    return capabilities.reasoning.levels.map((id) => {
      const label = `composerControls.thinking.level.${id}`;
      const known = intl.messages[label] !== undefined;
      return {
        id,
        // A level with no words yet shows the backend's identifier rather than a guessed name (R2).
        label: known ? intl.formatMessage({ id: label }) : id,
        ...(known ? { description: intl.formatMessage({ id: `${label}.description` }) } : {}),
        locked: !capabilities.capabilities.reasoning_levels.includes(id),
      };
    });
  }, [capabilities, intl]);

  const categories: SkillCategory[] = (library?.categories ?? [])
    // Deep research and Council write one answer: a way to work through a conversation is not theirs.
    .filter((category) => sendWith === "message" || !category.chat_only)
    .map((category) => ({
      id: category.id,
      name: category.name,
      skills: category.skills.map((skill) => ({
        id: skill.id,
        name: skill.name,
        description: skill.description,
      })),
    }));
  const categoryOf = (skillId: string) =>
    categories.find((category) => category.skills.some((skill) => skill.id === skillId));
  const chooseSkill = (skillId: string) => {
    const category = categoryOf(skillId);
    if (category !== undefined)
      update((current) => ({ ...current, skills: { ...current.skills, [category.id]: skillId } }));
  };
  const chosenSkills: ComposerSkill[] = categories.flatMap((category) => {
    const skill = category.skills.find((option) => option.id === draft.skills[category.id]);
    return skill === undefined
      ? []
      : [
          {
            id: skill.id,
            label: skill.name,
            onRemove: () =>
              update((current) => ({
                ...current,
                skills: { ...current.skills, [category.id]: null },
              })),
          },
        ];
  });

  // A skill the draft names, offered above the field once typing pauses; closed ones stay closed.
  const matched = useSkillMatch(draft.text);
  const [declinedSkills, setDeclinedSkills] = useState<ReadonlySet<string>>(new Set());
  const offered = matched.find(
    (id) =>
      !declinedSkills.has(id) &&
      !Object.values(draft.skills).includes(id) &&
      categoryOf(id) !== undefined,
  );
  const offeredName = categories
    .flatMap((category) => category.skills)
    .find((skill) => skill.id === offered)?.name;
  const suggestion: ComposerSuggestion | null =
    offered === undefined || offeredName === undefined
      ? null
      : {
          key: offered,
          message: t("chat.skill.suggest", { skill: offeredName }),
          acceptLabel: t("chat.skill.use"),
          onAccept: () => chooseSkill(offered),
          onDismiss: () => setDeclinedSkills((all) => new Set(all).add(offered)),
        };

  // The Library's items matching what follows `@`, searched while that list is open.
  const [libraryQuery, setLibraryQuery] = useState<string | null>(null);
  const libraryMatches = useLibraryScope(libraryQuery);
  // The Library as the Sources panel searches it, while the panel is open.
  const [pickerQuery, setPickerQuery] = useState<string | null>(null);
  const pickerMatches = useLibraryScope(pickerQuery, PICKER_RESULTS);

  // Their Writer documents, read while either list is open.
  const documentMatches = useDocumentScope(libraryQuery !== null || pickerQuery !== null);

  /**
   * What the student studies, in their profile's words, for the Sources panel's "My studies"; null for
   * anyone else, who has no studies of their own, and the choice is not offered.
   */
  const studiesOf = (person: typeof me): string | null => {
    if (person?.role !== "student") return null;
    const major = person.major?.name ?? null;
    const university = person.university?.name ?? null;
    if (major !== null && university !== null) {
      return t("sourcePicker.course.both", {
        major: isolate(major),
        university: isolate(university),
      });
    }
    return major ?? university;
  };

  // The catalogue as the Sources panel offers it, while the panel is open: the student's own plan, or
  // what matches the search from any university (46-courses.md §4.4).
  const [courseQuery, setCourseQuery] = useState<string | null>(null);
  const typedCourse = useSettledQuery(courseQuery ?? "");
  const mine = useMyCourses(courseQuery !== null);
  const found = useCourseSearch(courseQuery === null ? "" : typedCourse);
  const courseList = typedCourse === "" ? mine : found;
  const catalogueLocale = languageOf(intl);
  const courseOptions = useMemo(() => {
    if (courseQuery === null) return [];
    if (typedCourse === "") {
      return (mine.data ?? []).map(({ course }) => ({
        id: course.id,
        label: courseLabel(catalogueLocale, course),
      }));
    }
    return (found.data ?? []).map((course) => ({
      id: course.id,
      label: courseLabel(catalogueLocale, course),
      description: nameIn(catalogueLocale, course.university),
    }));
  }, [courseQuery, typedCourse, mine.data, found.data, catalogueLocale]);

  // A course page's "Ask about this course" opens the new chat with its course chosen: taken into the
  // draft once the course is read, then dropped from the address, so Back or a reload never chooses it
  // again over what the student changed.
  const newChatSearch: NewChatSearch = useSearch({ strict: false });
  const askedCourseId = threadId === null ? (newChatSearch.course ?? null) : null;
  const examWords = t("chat.starters.exam.course.text");
  const askedForExam = newChatSearch.start === "exam";
  const askedCourse = useCourse(askedCourseId);
  // Courses are not for this person (a researcher): nothing will be read, and the address lets go of it.
  const courseless = me !== undefined && !usesCourses(me);
  useEffect(() => {
    if (askedCourseId === null) return;
    const course = askedCourse.data;
    if (course === undefined && !askedCourse.isError && !courseless) return;
    if (course !== undefined) {
      actions.update(NEW_DRAFT, (current) => ({
        ...current,
        scope: courseScope({ id: course.id, label: courseLabel(catalogueLocale, course) }),
        ...(askedForExam && current.text.trim() === "" ? { text: examWords } : {}),
      }));
      field.current?.focus();
    }
    void navigate({ to: "/", search: {}, replace: true });
  }, [
    askedCourseId,
    askedCourse.data,
    askedCourse.isError,
    askedForExam,
    courseless,
    examWords,
    actions,
    catalogueLocale,
    field,
    navigate,
  ]);

  // What the message can be narrowed to: the student's ready files in this thread and in this draft.
  const files = useMemo(() => {
    const ready = new Map<string, string>();
    for (const message of detail?.messages ?? []) {
      if (me === undefined || message.author_user_id !== me.id) continue;
      for (const attachment of message.attachments) {
        if (attachment.ingest_status === "ready") ready.set(attachment.id, attachment.filename);
      }
    }
    for (const attachment of draft.attachments) {
      const server = attachment.serverId === null ? undefined : statuses.get(attachment.serverId);
      if (server?.ingest_status === "ready") ready.set(server.id, attachment.name);
    }
    return [...ready].map(([id, label]) => ({ id, label }));
  }, [detail, draft.attachments, statuses, me]);

  const menus: ComposerMenu[] = [
    {
      trigger: "/",
      label: t("composerControls.skills.trigger"),
      empty: t("chat.menu.noSkills"),
      items: (query) =>
        categories
          .flatMap((category) => category.skills)
          .filter((skill) =>
            `${skill.id} ${skill.name}`
              .toLocaleLowerCase(intl.locale)
              .includes(query.toLocaleLowerCase(intl.locale)),
          )
          .map((skill) => ({ id: skill.id, label: skill.name, description: skill.description })),
      onChoose: (item) => chooseSkill(item.id),
    },
    {
      trigger: "@",
      label: t("chat.menu.scope"),
      empty: t("chat.menu.noFiles"),
      // This thread's ready files first, then the Library's items and Writer documents matching what is
      // typed (A §11).
      items: (query) => [
        ...files.filter((file) =>
          file.label.toLocaleLowerCase(intl.locale).includes(query.toLocaleLowerCase(intl.locale)),
        ),
        ...libraryMatches.items.map((item) => ({
          id: `${LIBRARY_ROW}${item.id}`,
          label: item.title,
          description: t("library.scope.row", { kind: t(scopeKindWords(item)) }),
        })),
        ...documentMatches.items
          .filter((item) =>
            item.title
              .toLocaleLowerCase(intl.locale)
              .includes(query.toLocaleLowerCase(intl.locale)),
          )
          .slice(0, SCOPE_RESULTS)
          .map((item) => ({
            id: `${DOCUMENT_ROW}${item.id}`,
            label: item.title,
            description: t("writer.title"),
          })),
      ],
      onQuery: setLibraryQuery,
      pending: libraryMatches.pending ? t("library.scope.searching") : undefined,
      // Adds to what is chosen, as the Sources panel does; another kind starts a new choice.
      onChoose: (item) =>
        update((current) => {
          const [kind, prefix] = item.id.startsWith(LIBRARY_ROW)
            ? (["library_item", LIBRARY_ROW] as const)
            : item.id.startsWith(DOCUMENT_ROW)
              ? (["document", DOCUMENT_ROW] as const)
              : (["attachment", ""] as const);
          const id = item.id.slice(prefix.length);
          // Said of it in the Sources panel, which may not list it: that it was retracted, if it was.
          const listed = kind === "library_item" && libraryMatches.items.find((it) => it.id === id);
          return {
            ...current,
            scope: withSource(current.scope, kind, {
              id,
              label: item.label,
              ...(listed ? { description: t(scopeKindWords(listed)) } : {}),
            }),
          };
        }),
    },
  ];

  // ---------- Files ----------

  const attachments = draft.attachments.map((attachment) =>
    attachmentItem(
      attachment,
      attachment.serverId === null ? undefined : statuses.get(attachment.serverId),
      uploads.canRetry(attachment.localId),
      { failure: failureWords, reason: reasonWords },
      intl,
    ),
  );
  const removeAttachment = (localId: string) => {
    uploads.forget(localId);
    update((current) => {
      const removed = current.attachments.find((attachment) => attachment.localId === localId);
      return {
        ...current,
        attachments: current.attachments.filter((attachment) => attachment.localId !== localId),
        scope:
          removed === undefined || removed.serverId === null
            ? current.scope
            : withoutSource(current.scope, removed.serverId),
      };
    });
  };

  // ---------- What stops a send, said in place ----------

  /** Extra credits bought from this composer, while the follower confirms them (doc 21 §9.3). */
  const creditState =
    pending?.kind === "overage" && confirmation !== null && barrier !== null
      ? confirmation.state
      : null;

  const seePlans = (
    <Button variant="outline" size="sm" onClick={() => void navigate({ to: "/plans" })}>
      {t("composerControls.seePlans")}
    </Button>
  );

  /**
   * Leaves to buy extra credits, keeping this block to restore on return (doc 21 §8.1). The code that
   * leaves loads on press, so none of it is in the first page's JavaScript (FRONTEND_TECH_STACK.md §8.1 D).
   */
  const buyCredits = (refused: Refusal) => {
    if (session.status !== "signed_in") return;
    const userId = session.userId;
    setLeaving("credits");
    import("../billing/leave")
      .then(({ leaveForPayment }) =>
        leaveForPayment(
          { client, queryClient, userId },
          {
            kind: "overage",
            block:
              refused.code === null
                ? null
                : {
                    code: refused.code,
                    pool: refused.pool,
                    resetAt: refused.resetAt?.toISOString() ?? null,
                    message: refused.message,
                    draftKey: refused.draftKey,
                  },
          },
        ),
      )
      .catch((error: unknown) => {
        setLeaving(null);
        toast(failureToast(error, intl, t("chat.limit.addCredits"), null, "buy-credits"));
      });
  };

  /**
   * A limit's one action (20-chat.md §5.6): "Add credits" where the backend offers them, "See plans"
   * otherwise; while bought credits are confirmed, Check again once that has stopped on its own.
   */
  const limitAction = (refused: Refusal): ReactNode => {
    if (creditState !== null) {
      return creditState === "unconfirmed" || creditState === "failed" ? (
        <Button
          variant="outline"
          size="sm"
          loading={confirmation?.checking === true}
          loadingLabel={t("billing.checking")}
          onClick={requestCheckAgain}
        >
          {t("billing.checkAgain")}
        </Button>
      ) : undefined;
    }
    if (refused.code === "free_allowance_exhausted" || !refused.overage) return seePlans;
    return (
      <Button
        variant="outline"
        size="sm"
        loading={leaving === "credits"}
        loadingLabel={t("plans.opening")}
        onClick={() => buyCredits(refused)}
      >
        {t("chat.limit.addCredits")}
      </Button>
    );
  };

  const unverified = me !== undefined && !me.email_verified;
  const limited = barrier !== null && barrier.code !== null && LIMITS.has(barrier.code);
  let blocked: ComposerBlock | undefined;
  if (unverified) {
    blocked = { reason: t("conversation.error.emailUnverified") };
  } else if (limited) {
    blocked = {
      reason:
        creditState !== null
          ? t(CREDIT_WORDS[creditState] ?? "billing.confirming.credits")
          : barrier.resetAt === null
            ? barrier.message
            : t(barrier.pool === "web_search" ? "chat.limit.searchUntil" : "chat.limit.until", {
                time: resetTime(intl, barrier.resetAt),
              }),
      action: limitAction(barrier),
    };
  } else if (convening) {
    blocked = { reason: t("chat.council.sending") };
  } else if (sendWith !== "message") {
    // Deep research and Council read neither files nor sources: nothing to wait for (note below).
  } else if (attachments.some((attachment) => attachment.status === "failed")) {
    // Sending waits on the files; adding another does not (doc 19 §14).
    blocked = { reason: t("chat.block.failedFile"), allowAttach: true };
  } else if (
    attachments.some(
      (attachment) => attachment.status === "pending" || attachment.status === "uploading",
    )
  ) {
    blocked = { reason: t("chat.block.uploading"), allowAttach: true };
  }

  // A follow-up pressed under an answer is sent as this composer sends: refused, the composer says why
  // and holds the question. While a limit or an unverified address blocks sending, the question is
  // put in the empty field beside the reason instead of being sent to be refused again.
  const askRef = useComposerAsk();
  useEffect(() => {
    // Follow-ups exist only under a thread's answers.
    if (threadId === null) return undefined;
    askRef.current = (question) => {
      if (unverified || limited) {
        actions.update(draftKey, (current) => withQuestion(current, question));
        return;
      }
      setRefusal(null);
      conversation.send(
        threadId,
        { content: question, ...(branch === null ? {} : { through_message_id: branch }) },
        [],
        onEnded(threadId, (current, turn) => withQuestion(current, turn.content)),
        onWaits(threadId, null),
      );
    };
    return () => {
      askRef.current = null;
    };
  });

  // A chosen course goes with the run, which is about it: only what is left behind is said to stay.
  const leavesFiles =
    draft.attachments.length > 0 ||
    (draft.scope !== null && courseOfRun(draft.scope, openThread) === null);
  const leftNote =
    sendWith === "message" || !leavesFiles
      ? undefined
      : t(sendWith === "research" ? "chat.research.leavesFiles" : "chat.council.leavesFiles");
  const note =
    answeredAt === null
      ? leftNote
      : t(sendWith === "message" ? "chat.limit.waits" : "chat.limit.until", {
          time: resetTime(intl, answeredAt),
        });

  const near: UsagePool[] =
    usage === undefined || limited || answeredAt !== null
      ? []
      : (["general", "web_search"] as const).filter((pool) => usage[pool].near);

  // The account did not load: what depends on it (the email check, the thinking level, whose messages
  // are whose) waits, and the page says so, with a way to try again (03-ia-map.md §4).
  const accountFailed = me === undefined && meQuery.isError;

  const banner: ReactNode = accountFailed ? (
    <Banner
      tone="failure"
      action={
        <Button variant="outline" size="sm" onClick={() => void meQuery.refetch()}>
          {t("chat.tryAgain")}
        </Button>
      }
    >
      {t("chat.account.failed")}
    </Banner>
  ) : unverified && me !== undefined ? (
    <UnverifiedBanner email={me.email} />
  ) : barrier !== null && !limited ? (
    <Banner tone="failure">{barrier.message}</Banner>
  ) : (
    <Banner tone={returnNotice === "cancelled" ? "info" : null}>
      {returnNotice === "cancelled" ? t("billing.cancelled") : null}
    </Banner>
  );

  return (
    <WorkspaceDock>
      {banner}
      <Composer
        ref={field}
        floating
        value={draft.text}
        onValueChange={(text) => update((current) => ({ ...current, text }))}
        onSend={() => void send()}
        running={running}
        onStop={
          ownRunning === undefined
            ? undefined
            : () => {
                conversation
                  .stop(ownRunning.key)
                  .catch((error: unknown) =>
                    toast(
                      failureToast(
                        error,
                        intl,
                        t("chat.stop.failed"),
                        null,
                        `stop-${ownRunning.key}`,
                      ),
                    ),
                  );
              }
        }
        stopping={ownRunning?.stopRequested === true}
        mode={draft.mode}
        onModeChange={
          running && sendWith === "message"
            ? (mode) => update((current) => ({ ...current, mode }))
            : undefined
        }
        placeholder={
          sendWith === "research"
            ? t("chat.research.placeholder")
            : sendWith === "council"
              ? t("chat.council.placeholder")
              : undefined
        }
        sendLabel={
          sendWith === "research"
            ? t("composer.send.research")
            : sendWith === "council"
              ? t("composer.send.council")
              : undefined
        }
        note={note}
        onAttach={
          registry === undefined
            ? undefined
            : (chosen) => {
                const maximum = uploads.attach(draftKey, chosen);
                if (maximum !== null) {
                  toast({ status: "failure", title: t("attachment.tooMany", { count: maximum }) });
                }
              }
        }
        accept={registry === undefined ? undefined : pickerAccept(registry.accepted)}
        attachDisabled={
          registry !== undefined && draft.attachments.length >= registry.max_per_message
        }
        attachments={attachments}
        onRemoveAttachment={removeAttachment}
        onRetryAttachment={(localId) => uploads.retry(localId)}
        scopes={
          draft.scope === null
            ? undefined
            : draft.scope.kind === "course_context"
              ? [
                  {
                    id: "course_context",
                    label: t("sourcePicker.course"),
                    kind: "course_context",
                    onRemove: () => update((current) => ({ ...current, scope: null })),
                  },
                ]
              : draft.scope.items.map((item) => ({
                  id: item.id,
                  label: item.label,
                  kind: draft.scope?.kind ?? "attachment",
                  onRemove: () =>
                    update((current) => ({
                      ...current,
                      scope: withoutSource(current.scope, item.id),
                    })),
                }))
        }
        skills={chosenSkills}
        suggestion={suggestion}
        menus={menus}
        controls={
          capabilities === undefined || me === undefined ? null : (
            <Suspense fallback={null}>
              <ComposerCapabilities
                levels={levels}
                // Council thinks at its own level (Settings, "How much Eulen thinks in Council").
                level={sendWith === "council" ? me.council_reasoning_default : me.reasoning_default}
                onLevelChange={sendWith === "council" ? setCouncilReasoning : setReasoning}
                research={researchState}
                council={councilState}
                sendWith={sendWith}
                onSendWithChange={(value) => setSendWith({ key: draftKey, value })}
                onStartResearch={startRun}
                researchOpen={research.open}
                onResearchOpenChange={(open) =>
                  onResearchChange({ open, question: open ? research.question : null })
                }
                onSeePlans={() => void navigate({ to: "/plans" })}
              />
            </Suspense>
          )
        }
        trailingControls={
          capabilities === undefined || me === undefined ? null : (
            <Suspense fallback={null}>
              <ComposerChoices
                categories={categories}
                skills={draft.skills}
                onSkillChange={(category, skill) =>
                  update((current) => ({
                    ...current,
                    skills: { ...current.skills, [category]: skill },
                  }))
                }
                sources={{
                  value: draft.scope,
                  onValueChange: (scope) =>
                    update((current) => ({
                      ...current,
                      scope:
                        scope === null
                          ? null
                          : scope.kind === "course_context"
                            ? { kind: "course_context", items: [] }
                            : scope.kind === "course" && scope.items[0] !== undefined
                              ? courseScope(scope.items[0])
                              : scope.kind === "course"
                                ? null
                                : {
                                    kind: scope.kind,
                                    items: scope.items.map(({ id, label, description }) => ({
                                      id,
                                      label,
                                      description,
                                    })),
                                  },
                    })),
                  files,
                  library: {
                    query: pickerQuery ?? "",
                    onQueryChange: setPickerQuery,
                    results: pickerMatches.items.map((item) => ({
                      id: item.id,
                      label: item.title,
                      description: t(scopeKindWords(item)),
                    })),
                    waiting: pickerMatches.waiting,
                    pending: pickerMatches.pending,
                    failed: pickerMatches.failed,
                    onRetry: pickerMatches.retry,
                  },
                  documents: {
                    results: documentMatches.items.map(({ id, title }) => ({ id, label: title })),
                    pending: documentMatches.pending,
                    failed: documentMatches.failed,
                    onRetry: documentMatches.retry,
                    onMore: documentMatches.more,
                  },
                  courses: courseless
                    ? null
                    : {
                        query: courseQuery ?? "",
                        onQueryChange: setCourseQuery,
                        results: courseOptions,
                        pending: courseList.isFetching,
                        failed: courseList.isError,
                        onRetry: () => void courseList.refetch(),
                      },
                  course: studiesOf(me),
                  max: MAX_SCOPE_IDS,
                  onOpenChange: (open) => {
                    setPickerQuery(open ? "" : null);
                    setCourseQuery(open ? "" : null);
                  },
                }}
              />
            </Suspense>
          )
        }
        blocked={blocked}
        offline={!online}
      />
      <UsageHint near={near} />
      {me === undefined ? null : <StudiesLine me={me} />}
    </WorkspaceDock>
  );
}
