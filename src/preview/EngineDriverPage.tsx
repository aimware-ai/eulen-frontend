import { type RefObject, useEffect, useMemo, useRef, useState } from "react";
import { ApiProvider, type ApiClient, createQueryClient } from "../lib/api";
import { useSession } from "../lib/auth";
import {
  ConversationProvider,
  type LiveTurn,
  useConversation,
  useCreateThread,
  useLiveTurns,
  useThread,
} from "../features/conversation";
import { PreviewI18nProvider } from "./PreviewI18n";
import { useT } from "./Specimen";

/*
 * Test fixture only: compiled out of production builds with the rest of the playground
 * (vite.config.ts). Not a chat screen, and not designed: it exists so the real-backend tests
 * (`e2e/backend`) can drive the conversation engine in a real browser.
 */

/** A turn as the tests read it: the engine's own state, with a failure reduced to what it says. */
interface DrivenTurn extends Omit<LiveTurn, "failure"> {
  failure: { code: string | null; message: string | null } | null;
}

interface EngineDriver {
  /** Opens a new thread and follows it, as a chat screen would; resolves with its id. */
  createThread(): Promise<string>;
  /** Sends a message into the followed thread; returns the turn's key (its `Idempotency-Key`). */
  send(content: string): string;
  stop(key: string): Promise<void>;
}

/** What the page shows the tests: the followed thread, its stored messages, and every turn state seen. */
interface EngineState {
  threadId: string | null;
  messages: { id: string; role: string; content: string; stopped_by_user_id: string | null }[];
  turns: DrivenTurn[];
  /** Every state each turn has reported, in order, including those it has since left the store. */
  log: DrivenTurn[];
}

declare global {
  interface Window {
    eulenEngine?: EngineDriver;
    eulenEngineState?: EngineState;
  }
}

function driven(turn: LiveTurn): DrivenTurn {
  return {
    ...turn,
    failure:
      turn.failure === null
        ? null
        : { code: turn.failure.code, message: turn.failure.error?.message ?? null },
  };
}

function Thread({ threadId, log }: { threadId: string; log: RefObject<DrivenTurn[]> }) {
  const thread = useThread(threadId);
  const turns = useLiveTurns(threadId);
  const messages = useMemo(
    () =>
      (thread.data?.messages ?? []).map((message) => ({
        id: message.id,
        role: message.role,
        content: message.content,
        stopped_by_user_id: message.stopped_by_user_id ?? null,
      })),
    [thread.data],
  );

  useEffect(() => {
    for (const turn of turns) log.current.push(driven(turn));
    window.eulenEngineState = { threadId, messages, turns: turns.map(driven), log: log.current };
  }, [threadId, messages, turns, log]);

  return (
    <pre data-testid="engine-state">
      {JSON.stringify({ threadId, messages, turns: turns.map(driven) }, null, 2)}
    </pre>
  );
}

function Driver() {
  const conversation = useConversation();
  // `mutateAsync` is stable; the mutation's result object is new on every render.
  const { mutateAsync: create } = useCreateThread();
  const [threadId, setThreadId] = useState<string | null>(null);
  const followed = useRef<string | null>(null);
  const log = useRef<DrivenTurn[]>([]);

  useEffect(() => {
    window.eulenEngine = {
      async createThread() {
        const thread = await create(null);
        followed.current = thread.id;
        setThreadId(thread.id);
        return thread.id;
      },
      send(content) {
        if (followed.current === null) throw new Error("Open a thread first.");
        return conversation.send(followed.current, { content });
      },
      stop: (key) => conversation.stop(key),
    };
    return () => {
      delete window.eulenEngine;
    };
  }, [conversation, create]);

  return threadId === null ? null : <Thread threadId={threadId} log={log} />;
}

function Page({ api }: { api: ApiClient }) {
  const t = useT();
  const session = useSession();
  const queryClient = useMemo(() => createQueryClient(), []);
  return (
    <main>
      <h1>{t("engine.title")}</h1>
      {session.status === "signed_in" ? (
        <ApiProvider client={api} queryClient={queryClient}>
          <ConversationProvider>
            <Driver />
          </ConversationProvider>
        </ApiProvider>
      ) : (
        <p data-testid="engine-signed-out">{t("engine.signedOut")}</p>
      )}
    </main>
  );
}

/**
 * The conversation engine (`src/features/conversation`) with the account signed in to this browser,
 * through the app's own API client (`main.tsx`), and nothing else on the page. It draws no interface:
 * `window.eulenEngine` drives it and `window.eulenEngineState` reports it.
 */
export function EngineDriverPage({ api }: { api: ApiClient }) {
  return (
    <PreviewI18nProvider locale="en">
      <Page api={api} />
    </PreviewI18nProvider>
  );
}
