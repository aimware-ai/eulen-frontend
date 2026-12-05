import {
  type InfiniteData,
  type QueryClient,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { createContext, type ReactNode, use, useEffect, useMemo, useState } from "react";
import { useStore } from "zustand";
import { useShallow } from "zustand/react/shallow";
import { createStore, type StoreApi } from "zustand/vanilla";
import { type ApiClient, type StreamTarget, useApiClient } from "../../lib/api";
import { logger } from "../../lib/log/log";
import {
  createThread,
  deleteThread,
  fetchThread,
  listThreads,
  renameThread,
  type Thread,
  type ThreadDetail,
  type ThreadPage,
  type TurnInput,
  type TurnMode,
  type TurnRequest,
  turnsSnapshotSchema,
} from "./api";
import { followTurn, isFinished, type LiveTurn, newTurn, type TurnHandle, turnOf } from "./turn";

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

export function threadKey(threadId: string) {
  return ["conversation", "thread", threadId] as const;
}

interface TurnStore {
  turns: Readonly<Record<string, LiveTurn>>;
}

interface Engine {
  store: StoreApi<TurnStore>;
  /** Follows a turn this tab submits, with the request that submits it. */
  start(turn: LiveTurn, submission: StreamTarget): void;
  /** Follows a thread's running turn, unless it is already followed or has finished here. */
  follow(request: TurnRequest): void;
  stop(key: string): Promise<void>;
  dismiss(key: string): void;
}

/** Whether a finished turn has something to tell the student, so it stays until dismissed. */
function hasNotice(turn: LiveTurn): boolean {
  if (turn.phase === "failed") return true;
  if (turn.phase === "done") return turn.truncated;
  return turn.phase === "withdrawn" && turn.withdrawnCode !== "withdrawn_by_author";
}

function createEngine(client: ApiClient, queryClient: QueryClient): Engine & { closeAll(): void } {
  const store = createStore<TurnStore>(() => ({ turns: {} }));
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
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: threadKey(turn.threadId) }),
      queryClient.invalidateQueries({ queryKey: THREADS_KEY }),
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
      const running = queryClient.getQueryData<ThreadDetail>(threadKey(request.thread_id))?.turns
        .running;
      if (running?.id === request.id) {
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

  function begin(turn: LiveTurn, submission: StreamTarget | null) {
    store.setState(({ turns }) => ({ turns: { ...turns, [turn.key]: turn } }));
    live.add(turn.key);
    if (submission !== null) unnamed.set(turn.key, turn.threadId);
    const handle = followTurn(client, turn, submission, (next) => {
      // A turn dismissed or removed while its stream was still closing says nothing more.
      if (!live.has(next.key)) return;
      const before = store.getState().turns[next.key];
      store.setState(({ turns }) => ({ turns: { ...turns, [next.key]: next } }));
      // The backend has just named a turn this tab submitted: a turn the thread named meanwhile is this
      // one, and its own stream carries it, or another, which is followed now.
      if (submission !== null && next.requestId !== null && before?.requestId !== next.requestId) {
        held.delete(next.requestId);
        if (unnamed.delete(next.key)) release();
      }
      if (isFinished(next.phase) && (before === undefined || !isFinished(before.phase))) {
        if (next.requestId !== null) finished.add(next.requestId);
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
 * One thread: its messages and its turns, kept current while it is shown. Its activity stream replaces
 * the turns as they change, and every turn that starts in it — this student's from another tab, or a
 * study group member's — is followed live.
 */
export function useThread(threadId: string) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const engine = useEngine();
  const query = useQuery({
    queryKey: threadKey(threadId),
    queryFn: ({ signal }) => fetchThread(client, threadId, signal),
  });

  const running = query.data?.turns.running ?? null;
  useEffect(() => {
    if (running !== null) engine.follow(running);
  }, [engine, running]);

  useEffect(() => {
    const stream = client.stream({
      path: `/v1/threads/${encodeURIComponent(threadId)}/activity`,
      onEvent: ({ event, data }) => {
        if (event !== "turns") {
          // Deep research's progress also arrives here; its own surface reads it.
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
        const parsed = turnsSnapshotSchema.safeParse(payload);
        if (!parsed.success) {
          log.warn("A thread's turns were not in the expected shape");
          return;
        }
        queryClient.setQueryData<ThreadDetail>(threadKey(threadId), (detail) =>
          detail === undefined ? detail : { ...detail, turns: parsed.data },
        );
      },
    });
    return () => stream.close();
  }, [client, queryClient, threadId]);

  return query;
}

export function useCreateThread() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => createThread(client),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: THREADS_KEY }),
  });
}

export function useRenameThread() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ threadId, title }: { threadId: string; title: string }) =>
      renameThread(client, threadId, title),
    onSuccess: (thread: Thread) => {
      queryClient.setQueryData<ThreadDetail>(threadKey(thread.id), (detail) =>
        detail === undefined ? detail : { ...detail, thread },
      );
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
    },
  });
}

export function useDeleteThread() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (threadId: string) => deleteThread(client, threadId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: THREADS_KEY }),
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

export interface Conversation {
  /** Sends a new turn into a thread. Resolves with the turn's key, at once: its progress is live. */
  send(threadId: string, input: TurnInput): string;
  /** Edits one of the student's own messages: the thread forks, and a new answer follows. */
  edit(threadId: string, messageId: string, content: string, mode?: TurnMode): string;
  /** Another answer to one of the student's own messages, named by that message's id. */
  regenerate(threadId: string, userMessageId: string, mode?: TurnMode): string;
  /** Stops a turn: cancels its answer, or withdraws it while it waits. */
  stop(key: string): Promise<void>;
  /** Forgets a finished turn whose notice the student has seen. */
  dismiss(key: string): void;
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
    ): string {
      // One key per submission, kept for every reconnection of it and never used again (§4.2).
      const key = crypto.randomUUID();
      engine.start(newTurn({ key, threadId, kind, content }), { ...target, idempotencyKey: key });
      return key;
    }
    return {
      send: (threadId, input) =>
        submit(threadId, "send", input.content, {
          method: "POST",
          path: `/v1/threads/${encodeURIComponent(threadId)}/messages`,
          body: input,
        }),
      edit: (threadId, messageId, content, mode) =>
        submit(threadId, "edit", content, {
          method: "PATCH",
          path: `/v1/messages/${encodeURIComponent(messageId)}`,
          body: mode === undefined ? { content } : { content, mode },
        }),
      regenerate: (threadId, userMessageId, mode) =>
        submit(threadId, "regenerate", "", {
          method: "POST",
          path: `/v1/messages/${encodeURIComponent(userMessageId)}/regenerate`,
          body: mode === undefined ? {} : { mode },
        }),
      stop: (key) => engine.stop(key),
      dismiss: (key) => engine.dismiss(key),
    };
  }, [engine]);
}
