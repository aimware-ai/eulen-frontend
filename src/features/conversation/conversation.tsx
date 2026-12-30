import {
  type InfiniteData,
  type QueryClient,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useStore } from "zustand";
import { useShallow } from "zustand/react/shallow";
import { createStore, type StoreApi } from "zustand/vanilla";
import { type ApiClient, type StreamTarget, useApiClient } from "../../lib/api";
import { logger } from "../../lib/log/log";
import { z } from "../../lib/api/zod";
import { USAGE_KEY } from "../capabilities/queries";
import {
  councilProgressSchema,
  type CouncilProgress,
  type CouncilSession,
  isActive as isCouncilActive,
} from "../council/api";
import {
  isActive,
  type ResearchProgress,
  researchProgressSchema,
  type ResearchRun,
} from "../research/api";
import {
  type AnswerFeedback,
  type AnswerFeedbackInput,
  archiveThread,
  createThread,
  deleteFeedback,
  deleteMessage,
  fetchThread,
  fetchTurnRequest,
  fileThread,
  listThreads,
  type Message,
  putFeedback,
  renameThread,
  restoreMessage,
  restoreThread,
  rewordTurnRequest,
  type Thread,
  withdrawTurnRequest,
  type ThreadDetail,
  type ThreadPage,
  type TurnInput,
  type TurnMode,
  type TurnRequest,
  turnsSnapshotSchema,
} from "./api";
import {
  fateOf,
  followTurn,
  isFinished,
  type LiveTurn,
  newTurn,
  type SentAttachment,
  type TurnHandle,
  turnOf,
} from "./turn";

/**
 * The conversation engine's React surface: threads from the query cache, and live turns in a store
 * the turn streams feed (FRONTEND_TECH_STACK.md §3.5: streaming state lives in a dedicated store fed by
 * the SSE client). A finished turn hands over to the thread it belongs to: the thread is read again, and
 * the turn leaves the store once the thread holds its answer — unless there is something to tell the
 * student about how it ended (`turnNotice`: a failure, an answer cut at its length limit, a message
 * removed), in which case it stays, with why, until it is dismissed. Its answer is the thread's to show.
 *
 * Each submission is followed once: a running turn seen in the thread's activity is not followed again
 * when it is one this tab sent, nor once it has finished here. The activity can name this tab's turn
 * before its own stream does (the backend publishes the snapshot inside the submission), so while a
 * submission of this tab is still unnamed in a thread, a running turn the thread names is held rather
 * than followed: once the submission is named, the held turn is dropped if it is that submission and
 * followed if it is another; if the submission ends unnamed, the held turn is followed.
 */

const log = logger("conversation");

export const THREADS_KEY = ["conversation", "threads"] as const;

/** Every reading of one thread: its present, and each branch a reader chose (`threadViewKey`). */
export function threadKey(threadId: string) {
  return ["conversation", "thread", threadId] as const;
}

/**
 * One reading of a thread: its present (`branch` null), or the branch through a chosen message (W5). A
 * thread's turns are the thread's, whichever branch is read, so they are written to every reading.
 */
export function threadViewKey(threadId: string, branch: string | null) {
  return [...threadKey(threadId), branch] as const;
}

/** Writes a thread's turns, or its record, into every reading of it in the cache. */
function updateReadings(
  queryClient: QueryClient,
  threadId: string,
  update: (detail: ThreadDetail) => ThreadDetail,
) {
  queryClient.setQueriesData<ThreadDetail>({ queryKey: threadKey(threadId) }, (detail) =>
    detail === undefined ? detail : update(detail),
  );
}

/** Changes one message in every reading of its thread; a reading without it is left as it is. */
function setMessage(
  queryClient: QueryClient,
  threadId: string,
  messageId: string,
  update: (message: Message) => Message,
) {
  updateReadings(queryClient, threadId, (detail) =>
    detail.messages.some((message) => message.id === messageId)
      ? {
          ...detail,
          messages: detail.messages.map((message) =>
            message.id === messageId ? update(message) : message,
          ),
        }
      : detail,
  );
}

/** `follow_ups` on a thread's activity: the questions written under one finished answer. */
const followUpsEventSchema = z.object({
  message_id: z.uuid(),
  questions: z.array(z.string()),
});

/**
 * Rates an answer, or takes the rating back (`rating: null`). The new rating shows at once in every
 * reading of the thread; when saving fails, the one before is put back and the error is the caller's
 * to say.
 *
 * Saves run one at a time, so the backend keeps the last choice made, and only the newest save of an
 * answer writes what it got back: an earlier one answering while a later one waits would otherwise
 * show a choice the student already changed. Offline, a save fails at once rather than waiting
 * unseen for the connection.
 */
export function useAnswerFeedback(threadId: string) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  /** Per answer: the newest save's number, saves still running, and what the backend last held. */
  const saves = useRef(
    new Map<string, { latest: number; running: number; held: AnswerFeedback | null }>(),
  );
  return useMutation({
    scope: { id: `answer-feedback:${threadId}` },
    networkMode: "always",
    mutationFn: async ({
      messageId,
      input,
    }: {
      messageId: string;
      input: AnswerFeedbackInput | null;
    }): Promise<AnswerFeedback | null> =>
      input === null
        ? deleteFeedback(client, messageId).then(() => null)
        : putFeedback(client, messageId, input),
    onMutate: async ({ messageId, input }) => {
      // A read of the thread already on its way may answer from before this choice and land after it.
      await queryClient.cancelQueries({ queryKey: threadKey(threadId) });
      const shown =
        queryClient
          .getQueriesData<ThreadDetail>({ queryKey: threadKey(threadId) })
          .flatMap(([, detail]) => detail?.messages ?? [])
          .find((message) => message.id === messageId)?.feedback ?? null;
      const entry = saves.current.get(messageId);
      const save =
        entry === undefined || entry.running === 0
          ? { latest: (entry?.latest ?? 0) + 1, running: 1, held: shown }
          : { ...entry, latest: entry.latest + 1, running: entry.running + 1 };
      saves.current.set(messageId, save);
      setMessage(queryClient, threadId, messageId, (message) => ({
        ...message,
        feedback:
          input === null
            ? null
            : {
                rating: input.rating,
                reasons: [...input.reasons],
                note: input.note,
                updated_at: message.feedback?.updated_at ?? new Date().toISOString(),
              },
      }));
      return { number: save.latest };
    },
    onSettled: (stored, error, { messageId }, context) => {
      const save = saves.current.get(messageId);
      if (save === undefined || context === undefined) return;
      save.running -= 1;
      if (error === null) save.held = stored ?? null;
      // A later save is on its way: what it shows stays until it answers.
      if (context.number !== save.latest) return;
      setMessage(queryClient, threadId, messageId, (message) => ({
        ...message,
        feedback: save.held,
      }));
    },
  });
}

/**
 * Runs of a thread that ended while it was shown, with how each ended, so the card can say so: the
 * thread's own read lists only runs still waiting or working. Kept on this client only.
 */
export function endedRunsKey(threadId: string) {
  return ["research", "ended", threadId] as const;
}

/**
 * A round of a thread's Deep research run finished, or the run ended (`research_progress`): the run
 * is updated in every reading of its thread; one that ended leaves the thread's runs for its ended
 * ones, and a finished one's report is read into the thread.
 */
function applyResearchProgress(
  queryClient: QueryClient,
  threadId: string,
  progress: ResearchProgress,
) {
  const known = queryClient
    .getQueriesData<ThreadDetail>({ queryKey: threadKey(threadId) })
    .flatMap(([, detail]) => detail?.research_runs ?? [])
    .find((run) => run.id === progress.run_id);
  const ended = !isActive(progress.status);
  updateReadings(queryClient, threadId, (detail) => {
    const present = detail.research_runs.some((run) => run.id === progress.run_id);
    if (ended) {
      return {
        ...detail,
        research_runs: detail.research_runs.filter((run) => run.id !== progress.run_id),
      };
    }
    if (!present) {
      // A run that started elsewhere: its question is not in the event, so the thread is read again.
      return detail;
    }
    return {
      ...detail,
      research_runs: detail.research_runs.map((run) =>
        run.id === progress.run_id
          ? { ...run, status: progress.status, batches_completed: progress.batches_completed }
          : run,
      ),
    };
  });
  if (ended && known !== undefined) {
    queryClient.setQueryData<ResearchRun[]>(endedRunsKey(threadId), (runs = []) => [
      ...runs.filter((run) => run.id !== known.id),
      {
        ...known,
        status: progress.status,
        batches_completed: progress.batches_completed,
        message_id: progress.message_id ?? known.message_id,
      },
    ]);
  }
  if (ended || known === undefined) {
    // The report is now an answer in the thread; or a run this reading did not know of has begun.
    void queryClient.invalidateQueries({ queryKey: threadKey(threadId) });
  }
}

/**
 * Sessions of a thread that ended while it was shown, with how each ended, so the card can say so: the
 * thread's own read lists only sessions still waiting or working. Kept on this client only.
 */
export function endedSessionsKey(threadId: string) {
  return ["council", "ended", threadId] as const;
}

/**
 * A thread's Council session started or ended (`council_progress`, D40): the
 * session is updated in every reading of its thread; one that ended leaves the thread's sessions for
 * its ended ones, and a finished one's answer is read into the thread.
 */
function applyCouncilProgress(
  queryClient: QueryClient,
  threadId: string,
  progress: CouncilProgress,
) {
  const known = queryClient
    .getQueriesData<ThreadDetail>({ queryKey: threadKey(threadId) })
    .flatMap(([, detail]) => detail?.council_sessions ?? [])
    .find((session) => session.id === progress.session_id);
  const ended = !isCouncilActive(progress.status);
  const update = (session: CouncilSession): CouncilSession => ({
    ...session,
    status: progress.status,
    message_id: progress.message_id ?? session.message_id,
  });
  updateReadings(queryClient, threadId, (detail) => {
    if (ended) {
      return {
        ...detail,
        council_sessions: detail.council_sessions.filter(
          (session) => session.id !== progress.session_id,
        ),
      };
    }
    // A session that started elsewhere: its question is not in the event, so the thread is read again.
    if (!detail.council_sessions.some((session) => session.id === progress.session_id))
      return detail;
    return {
      ...detail,
      council_sessions: detail.council_sessions.map((session) =>
        session.id === progress.session_id ? update(session) : session,
      ),
    };
  });
  if (ended && known !== undefined) {
    queryClient.setQueryData<CouncilSession[]>(endedSessionsKey(threadId), (sessions = []) => [
      ...sessions.filter((session) => session.id !== known.id),
      update(known),
    ]);
  }
  if (ended || known === undefined) {
    void queryClient.invalidateQueries({ queryKey: threadKey(threadId) });
  }
}

/** Whether any reading of the thread in the cache names `requestId` as its running turn. */
function namesRunning(queryClient: QueryClient, threadId: string, requestId: string): boolean {
  return queryClient
    .getQueriesData<ThreadDetail>({ queryKey: threadKey(threadId) })
    .some(([, detail]) => detail?.turns.running?.id === requestId);
}

interface TurnStore {
  turns: Readonly<Record<string, LiveTurn>>;
  /**
   * What finished answers' streams said beside their words, by the answer's message id: whether deep
   * research was suggested. The backend does not store it, and a finished turn leaves `turns` once its
   * thread holds the answer, so it is kept here, for as long as this tab is open.
   */
  signals: Readonly<Record<string, AnswerSignals>>;
}

/** What one answer's stream suggested, kept after its turn hands over to the thread. */
export interface AnswerSignals {
  deepResearchSuggested: boolean;
}

/** Told once, with the turn as it ended, when a submission of this tab finishes. */
export type TurnEnded = (turn: LiveTurn) => void;

/**
 * Told once, with the turn as the backend named it, when a submission of this tab is accepted to wait
 * behind a running turn.
 */
export type TurnWaits = (turn: LiveTurn) => void;

interface Engine {
  store: StoreApi<TurnStore>;
  /** Follows a turn this tab submits, with the request that submits it. */
  start(turn: LiveTurn, submission: StreamTarget, onEnded?: TurnEnded, onWaits?: TurnWaits): void;
  /** Follows a thread's running turn, unless it is already followed or has finished here. */
  follow(request: TurnRequest): void;
  stop(key: string): Promise<void>;
  /** Tells the turn following a waiting submission, if this tab has one, its reworded words. */
  reworded(requestId: string, content: string): void;
  dismiss(key: string): void;
}

/** Whether a turn waits behind another and the backend has named it. */
function waitsNamed(turn: LiveTurn | undefined): boolean {
  return turn?.phase === "waiting" && turn.requestId !== null;
}

/** Whether a finished turn has something to tell the student, so it stays until dismissed. */
function hasNotice(turn: LiveTurn): boolean {
  if (turn.phase === "failed") return true;
  if (turn.phase === "done") return turn.truncated;
  return turn.phase === "withdrawn" && turn.withdrawnCode !== "withdrawn_by_author";
}

function createEngine(client: ApiClient, queryClient: QueryClient): Engine & { closeAll(): void } {
  const store = createStore<TurnStore>(() => ({ turns: {}, signals: {} }));
  const handles = new Map<string, TurnHandle>();
  /** The turns being followed, from before their stream's first report until they are removed. */
  const live = new Set<string>();
  /**
   * Submissions whose turn finished while followed here. The thread can still name one as running
   * for a moment after its last event (the backend records the end after sending it); following it
   * again would replay its whole answer.
   */
  const finished = new Set<string>();
  /** This tab's submissions that the backend has not named yet, by key, with their thread. */
  const unnamed = new Map<string, string>();
  /** Running turns a thread named while one of this tab's submissions in it was still unnamed. */
  const held = new Map<string, TurnRequest>();

  const remove = (key: string) => {
    if (unnamed.delete(key)) release();
    live.delete(key);
    handles.get(key)?.close();
    handles.delete(key);
    store.setState(({ turns }) => {
      const { [key]: _removed, ...rest } = turns;
      return { turns: rest };
    });
  };

  const settle = async (turn: LiveTurn) => {
    // The finished answer, its sources and the thread's new title are the thread's to show now.
    // What is left is read again too: the turn's own `budget` event reaches its author alone, and a
    // turn that ended early may have spent nothing (doc 19 §8 item 5).
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: threadKey(turn.threadId) }),
      queryClient.invalidateQueries({ queryKey: THREADS_KEY }),
      queryClient.invalidateQueries({ queryKey: USAGE_KEY }),
    ]);
    if (!hasNotice(turn)) remove(turn.key);
  };

  const followed = (requestId: string, except: string | null) =>
    Object.values(store.getState().turns).find(
      (turn) => turn.requestId === requestId && turn.key !== except,
    );

  /** Follows a thread's running turn, or holds it while a submission of this tab there is unnamed. */
  function follow(request: TurnRequest) {
    if (request.generation_id === null || finished.has(request.id)) return;
    if (followed(request.id, null) !== undefined) return;
    if ([...unnamed.values()].includes(request.thread_id)) {
      held.set(request.id, request);
      return;
    }
    held.delete(request.id);
    begin(turnOf(request), null);
  }

  /**
   * Follows each held turn whose thread no longer has an unnamed submission of this tab, if the thread
   * still names it running. One that ended meanwhile is not followed (that would only replay a finished
   * answer), but its thread is read again, as following it to its end would have done, so its answer
   * is not missing from the screen.
   */
  function release() {
    const threads = new Set(unnamed.values());
    for (const request of held.values()) {
      if (threads.has(request.thread_id)) continue;
      held.delete(request.id);
      if (namesRunning(queryClient, request.thread_id, request.id)) {
        follow(request);
        continue;
      }
      Promise.all([
        queryClient.invalidateQueries({ queryKey: threadKey(request.thread_id) }),
        queryClient.invalidateQueries({ queryKey: THREADS_KEY }),
      ]).catch((error: unknown) => {
        log.warn("A thread whose held turn ended could not be read again: {error}", { error });
      });
    }
  }

  function begin(
    turn: LiveTurn,
    submission: StreamTarget | null,
    onEnded?: TurnEnded,
    onWaits?: TurnWaits,
  ) {
    store.setState(({ turns }) => ({ turns: { ...turns, [turn.key]: turn } }));
    live.add(turn.key);
    if (submission !== null) unnamed.set(turn.key, turn.threadId);
    const handle = followTurn(client, turn, submission, (next) => {
      // A turn dismissed or removed while its stream was still closing says nothing more.
      if (!live.has(next.key)) return;
      const before = store.getState().turns[next.key];
      store.setState(({ turns }) => ({ turns: { ...turns, [next.key]: next } }));
      // The allowance after this turn, as the backend counts it, replaces what was read (doc 19 §6).
      if (next.budget !== null && next.budget !== before?.budget) {
        queryClient.setQueryData(USAGE_KEY, next.budget);
      }
      // The backend has just named a turn this tab submitted: a turn the thread named meanwhile is this
      // one, and its own stream carries it, or another, which is followed now.
      if (submission !== null && next.requestId !== null && before?.requestId !== next.requestId) {
        held.delete(next.requestId);
        if (unnamed.delete(next.key)) release();
      }
      if (waitsNamed(next) && !waitsNamed(before)) onWaits?.(next);
      if (isFinished(next.phase) && (before === undefined || !isFinished(before.phase))) {
        if (next.requestId !== null) finished.add(next.requestId);
        const answerId = next.messageId;
        if (answerId !== null && next.deepResearchSuggested) {
          store.setState(({ signals }) => ({
            signals: {
              ...signals,
              [answerId]: { deepResearchSuggested: true },
            },
          }));
        }
        onEnded?.(next);
        // A submission that ended before the backend named it: what the thread named is another turn.
        if (unnamed.delete(next.key)) release();
        settle(next).catch((error: unknown) => {
          log.warn("A finished turn's thread could not be read again: {error}", { error });
        });
      }
    });
    handles.set(turn.key, handle);
  }

  return {
    store,
    start: begin,
    follow,
    stop(key) {
      return handles.get(key)?.stop() ?? Promise.resolve();
    },
    reworded(requestId, content) {
      const turn = Object.values(store.getState().turns).find(
        (each) => each.requestId === requestId,
      );
      if (turn !== undefined) handles.get(turn.key)?.reworded(content);
    },
    dismiss: remove,
    closeAll() {
      for (const handle of handles.values()) handle.close();
      handles.clear();
      live.clear();
      unnamed.clear();
      held.clear();
    },
  };
}

const EngineContext = createContext<Engine | null>(null);

/**
 * Holds the turns followed below it. Mount it at chat's layout route, inside the signed-in scope, so
 * the engine loads with chat and not with the first screen (FRONTEND_TECH_STACK.md §4.5). Every stream
 * closes when it unmounts: leaving never stops a turn, only following it.
 */
export function ConversationProvider({ children }: { children: ReactNode }) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const [engine] = useState(() => createEngine(client, queryClient));
  useEffect(() => () => engine.closeAll(), [engine]);
  return <EngineContext value={engine}>{children}</EngineContext>;
}

function useEngine(): Engine {
  const engine = use(EngineContext);
  if (engine === null)
    throw new Error("The conversation hooks need a <ConversationProvider> above.");
  return engine;
}

// --------------------------------------------------------------------------------- threads ---

/** The student's threads, newest first, a page at a time. */
export function useThreads() {
  const client = useApiClient();
  return useInfiniteQuery({
    queryKey: THREADS_KEY,
    queryFn: ({ pageParam, signal }) => listThreads(client, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (page: ThreadPage) => page.next_cursor,
  });
}

/**
 * The student's conversations filed under one course (46-courses.md §4.3), newest first: a course page's
 * list. Under `THREADS_KEY`, so whatever refreshes the thread list refreshes this too.
 */
export function useCourseThreads(courseId: string) {
  const client = useApiClient();
  return useInfiniteQuery({
    queryKey: [...THREADS_KEY, "course", courseId],
    queryFn: ({ pageParam, signal }) => listThreads(client, pageParam, signal, courseId),
    initialPageParam: null as string | null,
    getNextPageParam: (page: ThreadPage) => page.next_cursor,
  });
}

/**
 * One reading of a thread from the cache, read once if it is not there: for what shows the thread
 * beside the conversation (its header, a source), which `useThread` keeps current.
 */
export function useThreadDetail(threadId: string | null, branch: string | null = null) {
  const client = useApiClient();
  return useQuery({
    queryKey: threadViewKey(threadId ?? "", branch),
    queryFn: ({ signal }) => {
      if (threadId === null) throw new Error("No thread is open");
      return fetchThread(client, threadId, branch, signal);
    },
    enabled: threadId !== null,
  });
}

/**
 * One thread: its messages and its turns, kept current while it is shown. Its activity stream replaces
 * the turns as they change, and every turn that starts in it — this student's from another tab, or a
 * study group member's — is followed live.
 *
 * `branch` names a message on the branch to read instead of the present (`?branch=`, W5), or is null.
 */
export function useThread(threadId: string, branch: string | null = null) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const engine = useEngine();
  const query = useThreadDetail(threadId, branch);

  const running = query.data?.turns.running ?? null;
  useEffect(() => {
    if (running !== null) engine.follow(running);
  }, [engine, running]);

  useEffect(() => {
    const stream = client.stream({
      path: `/v1/threads/${encodeURIComponent(threadId)}/activity`,
      onStatus: (status) => {
        // A run's start is told once, on this stream, and the next word is a round's end: a run the
        // thread was read as waiting may have started before the stream was listening, so the
        // thread is read again whenever the stream (re)opens while it lists one waiting.
        if (status !== "open") return;
        const waiting = queryClient
          .getQueriesData<ThreadDetail>({ queryKey: threadKey(threadId) })
          .some(
            ([, detail]) =>
              detail?.research_runs.some((run) => run.status === "queued") === true ||
              detail?.council_sessions.some((session) => session.status === "queued") === true,
          );
        if (waiting) void queryClient.invalidateQueries({ queryKey: threadKey(threadId) });
      },
      onEvent: ({ event, data }) => {
        if (
          event !== "turns" &&
          event !== "research_progress" &&
          event !== "council_progress" &&
          event !== "follow_ups"
        ) {
          log.debug("Ignored a thread activity event: {event}", { event });
          return;
        }
        let payload: unknown;
        try {
          payload = JSON.parse(data);
        } catch {
          log.warn("A thread activity event was not JSON");
          return;
        }
        if (event === "follow_ups") {
          const written = followUpsEventSchema.safeParse(payload);
          if (!written.success) {
            log.warn("A thread's follow-up questions were not in the expected shape");
            return;
          }
          setMessage(queryClient, threadId, written.data.message_id, (message) => ({
            ...message,
            follow_ups: written.data.questions,
          }));
          return;
        }
        if (event === "research_progress") {
          const progress = researchProgressSchema.safeParse(payload);
          if (!progress.success) {
            log.warn("A thread's research progress was not in the expected shape");
            return;
          }
          applyResearchProgress(queryClient, threadId, progress.data);
          return;
        }
        if (event === "council_progress") {
          const progress = councilProgressSchema.safeParse(payload);
          if (!progress.success) {
            log.warn("A thread's Council progress was not in the expected shape");
            return;
          }
          applyCouncilProgress(queryClient, threadId, progress.data);
          return;
        }
        const parsed = turnsSnapshotSchema.safeParse(payload);
        if (!parsed.success) {
          log.warn("A thread's turns were not in the expected shape");
          return;
        }
        updateReadings(queryClient, threadId, (detail) => ({ ...detail, turns: parsed.data }));
        // What waits may have been reworded in another tab or on another device: the turn following
        // it here learns its words now, since its own stream says them again only when it starts.
        for (const waiting of parsed.data.queue) engine.reworded(waiting.id, waiting.content);
      },
    });
    return () => stream.close();
  }, [client, queryClient, engine, threadId]);

  return query;
}

export function useCreateThread() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (course: string | null) => createThread(client, course),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: THREADS_KEY }),
  });
}

export function useRenameThread() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ threadId, title }: { threadId: string; title: string }) =>
      renameThread(client, threadId, title),
    onSuccess: (thread: Thread) => writeThread(queryClient, thread),
  });
}

/**
 * Files a conversation under a course, or (null) takes it out of the one it is in (46-courses.md §4.4).
 * Every course page's list is read again: the conversation may have left one and joined another.
 */
export function useFileThread() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ threadId, course }: { threadId: string; course: string | null }) =>
      fileThread(client, threadId, course),
    onSuccess: (thread: Thread) => {
      writeThread(queryClient, thread);
      void queryClient.invalidateQueries({ queryKey: [...THREADS_KEY, "course"] });
    },
  });
}

/** Puts a thread's new record into every reading of it and into the list. */
function writeThread(queryClient: QueryClient, thread: Thread) {
  updateReadings(queryClient, thread.id, (detail) => ({ ...detail, thread }));
  queryClient.setQueryData<InfiniteData<ThreadPage>>(THREADS_KEY, (data) =>
    data === undefined
      ? data
      : {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            threads: page.threads.map((each) => (each.id === thread.id ? thread : each)),
          })),
        },
  );
}

/**
 * Archives a thread: it leaves the list at once, and the list is read again once the backend has it.
 * If the backend refuses, the list is read again, so the thread comes back. Undo is `useRestoreThread`.
 */
export function useArchiveThread() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (threadId: string) => archiveThread(client, threadId),
    onMutate: async (threadId: string) => {
      await queryClient.cancelQueries({ queryKey: THREADS_KEY });
      queryClient.setQueryData<InfiniteData<ThreadPage>>(THREADS_KEY, (data) =>
        data === undefined
          ? data
          : {
              ...data,
              pages: data.pages.map((page) => ({
                ...page,
                threads: page.threads.filter((each) => each.id !== threadId),
              })),
            },
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: THREADS_KEY }),
  });
}

/** Undoes an archive: the thread returns to the list in its own place (eulen-backend #152, gap 3). */
export function useRestoreThread() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (threadId: string) => restoreThread(client, threadId),
    onSuccess: (thread: Thread) => writeThread(queryClient, thread),
    onSettled: () => queryClient.invalidateQueries({ queryKey: THREADS_KEY }),
  });
}

/**
 * Deletes an exchange: the student's message leaves every reading of its thread at once with Eulen's
 * answers to it, as the backend hides them (founder decision, 2026-12-07); the thread is then read
 * again, so what follows takes their place as the backend says (W8). If the backend refuses, the read
 * brings them back. Undo is `useRestoreMessage`.
 */
export function useDeleteMessage() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ messageId }: { threadId: string; messageId: string }) =>
      deleteMessage(client, messageId),
    onMutate: async ({ threadId, messageId }: { threadId: string; messageId: string }) => {
      await queryClient.cancelQueries({ queryKey: threadKey(threadId) });
      updateReadings(queryClient, threadId, (detail) => {
        const target = detail.messages.find((message) => message.id === messageId);
        const exchange = target?.role === "user";
        return {
          ...detail,
          messages: detail.messages.filter(
            (message) =>
              message.id !== messageId &&
              !(
                exchange &&
                message.role === "assistant" &&
                message.parent_message_id === messageId
              ),
          ),
        };
      });
    },
    onSettled: (_data, _error, { threadId }) =>
      queryClient.invalidateQueries({ queryKey: threadKey(threadId) }),
  });
}

/** Undoes a deletion: what it hid returns to its thread, which is read again to show it. */
export function useRestoreMessage() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ messageId }: { threadId: string; messageId: string }) =>
      restoreMessage(client, messageId),
    onSettled: (_data, _error, { threadId }) =>
      queryClient.invalidateQueries({ queryKey: threadKey(threadId) }),
  });
}

/**
 * Rewords a message waiting in a thread's queue, keeping its place (`PATCH /v1/turn-requests/{id}`).
 * The answer replaces the submission in the thread's turns; the activity stream says the same.
 */
export function useRewordTurn() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const engine = useEngine();
  return useMutation({
    mutationFn: ({ requestId, content }: { requestId: string; content: string }) =>
      rewordTurnRequest(client, requestId, content),
    onSuccess: (request: TurnRequest) => {
      engine.reworded(request.id, request.content);
      updateReadings(queryClient, request.thread_id, (detail) => ({
        ...detail,
        turns: {
          ...detail.turns,
          queue: detail.turns.queue.map((each) => (each.id === request.id ? request : each)),
        },
      }));
    },
  });
}

/**
 * Withdraws a message waiting in a thread's queue that this tab is not following (another member's,
 * by the thread's creator or the group's owner): `DELETE /v1/turn-requests/{id}`. The activity stream
 * then drops it from the queue; until it does, it leaves the cached queue here.
 */
export function useWithdrawTurn() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: TurnRequest) => withdrawTurnRequest(client, request.id),
    onSuccess: (_answer, request) =>
      updateReadings(queryClient, request.thread_id, (detail) => ({
        ...detail,
        turns: {
          ...detail.turns,
          queue: detail.turns.queue.filter((each) => each.id !== request.id),
        },
      })),
  });
}

// ----------------------------------------------------------------------------------- turns ---

/** The turns followed in a thread, oldest first: sent here, or seen starting in it. */
export function useLiveTurns(threadId: string): LiveTurn[] {
  const { store } = useEngine();
  const turns = useStore(
    store,
    useShallow(({ turns: all }) => Object.values(all).filter((turn) => turn.threadId === threadId)),
  );
  return turns;
}

/**
 * What finished answers' streams suggested in this tab, by answer: a quiet suggestion stays under its
 * answer after the turn hands over to the thread (`AnswerSignals`).
 */
export function useAnswerSignals(): Readonly<Record<string, AnswerSignals>> {
  const { store } = useEngine();
  return useStore(store, ({ signals }) => signals);
}

/** The threads with a turn this tab is following that has not finished: the rail marks them. */
export function useAnsweringThreads(): ReadonlySet<string> {
  const { store } = useEngine();
  const ids = useStore(
    store,
    useShallow(({ turns }) =>
      [
        ...new Set(
          Object.values(turns)
            .filter((turn) => !isFinished(turn.phase) && turn.phase !== "waiting")
            .map((turn) => turn.threadId),
        ),
      ].toSorted(),
    ),
  );
  return useMemo(() => new Set(ids), [ids]);
}

export interface Conversation {
  /**
   * Sends a new turn into a thread. Returns the turn's key at once: its progress is live. `sent` is the
   * files it carries, to show on the message while it is live.
   */
  send(
    threadId: string,
    input: TurnInput,
    sent?: readonly SentAttachment[],
    onEnded?: TurnEnded,
    onWaits?: TurnWaits,
  ): string;
  /** Edits one of the student's own messages: the thread forks, and a new answer follows. */
  edit(threadId: string, messageId: string, content: string, mode?: TurnMode): string;
  /** Another answer to one of the student's own messages, named by that message's id. */
  regenerate(threadId: string, userMessageId: string, mode?: TurnMode): string;
  /** Stops a turn: cancels its answer, or withdraws it while it waits. */
  stop(key: string): Promise<void>;
  /** Forgets a finished turn whose notice the student has seen. */
  dismiss(key: string): void;
}

/**
 * Reads what became of a submission this tab sent and is no longer following, as after the page was
 * loaded again (`GET /v1/turn-requests/{id}`, `fateOf`).
 */
export function useSubmissionFate(): (requestId: string) => Promise<LiveTurn | "waiting" | null> {
  const client = useApiClient();
  return useCallback(
    async (requestId: string) => fateOf(await fetchTurnRequest(client, requestId)),
    [client],
  );
}

/** Sending, editing, regenerating and stopping turns. */
export function useConversation(): Conversation {
  const engine = useEngine();
  return useMemo(() => {
    function submit(
      threadId: string,
      kind: LiveTurn["kind"],
      content: string,
      target: Omit<StreamTarget, "idempotencyKey">,
      known: Partial<Pick<LiveTurn, "attachments" | "questionId">> = {},
      onEnded?: TurnEnded,
      onWaits?: TurnWaits,
    ): string {
      // One key per submission, kept for every reconnection of it and never used again (§4.2).
      const key = crypto.randomUUID();
      engine.start(
        newTurn({ key, threadId, kind, content, ...known }),
        { ...target, idempotencyKey: key },
        onEnded,
        onWaits,
      );
      return key;
    }
    return {
      send: (threadId, input, sent, onEnded, onWaits) =>
        submit(
          threadId,
          "send",
          input.content,
          {
            method: "POST",
            path: `/v1/threads/${encodeURIComponent(threadId)}/messages`,
            body: input,
          },
          sent === undefined ? {} : { attachments: sent },
          onEnded,
          onWaits,
        ),
      edit: (threadId, messageId, content, mode) =>
        submit(threadId, "edit", content, {
          method: "PATCH",
          path: `/v1/messages/${encodeURIComponent(messageId)}`,
          body: mode === undefined ? { content } : { content, mode },
        }),
      regenerate: (threadId, userMessageId, mode) =>
        submit(
          threadId,
          "regenerate",
          "",
          {
            method: "POST",
            path: `/v1/messages/${encodeURIComponent(userMessageId)}/regenerate`,
            body: mode === undefined ? {} : { mode },
          },
          { questionId: userMessageId },
        ),
      stop: (key) => engine.stop(key),
      dismiss: (key) => engine.dismiss(key),
    };
  }, [engine]);
}
