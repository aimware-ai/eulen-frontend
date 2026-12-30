import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { useStore } from "zustand";
import { createStore, type StoreApi } from "zustand/vanilla";
import { isAbortError, isStillAtWork, untilAnswered } from "../../lib/api";
import { type Auth, useAuth } from "../../lib/auth";
import { type AskFailure, askFailureOf } from "./failures";

/** How long the app keeps asking for one answer before it says there is none yet. */
const PATIENCE_MS = 10 * 60_000;

interface AskState {
  busy: boolean;
  /** The answer has already been asked for again: it is taking longer, or waiting its turn. */
  waiting: boolean;
  failure: AskFailure | null;
}

interface Ask<T> {
  flush: () => Promise<boolean>;
  /** What is asked, whole: the same twice is one request. Read once the document is saved. */
  asked: () => string;
  send: (key: string, signal: AbortSignal) => Promise<T>;
  /** Whether an answer kept from an earlier ask is used up, so asking again means a new one. */
  spent?: (answer: T) => boolean;
}

/** One thing asked of Eulen about one document, one request at a time. */
class Asking {
  readonly store: StoreApi<AskState> = createStore<AskState>(() => ({
    busy: false,
    waiting: false,
    failure: null,
  }));
  #pending: { asked: string; key: string } | null = null;
  #stopping: AbortController | null = null;

  /**
   * Resolves with the answer, or with null where there is none: `failure` says why, unless it was
   * stopped or one is already being asked for.
   */
  run = async <T>({ flush, asked, send, spent }: Ask<T>): Promise<T | null> => {
    if (this.store.getState().busy) return null;
    const controller = new AbortController();
    const { signal } = controller;
    this.#stopping = controller;
    this.store.setState({ busy: true, waiting: false, failure: null });
    const answered = (key: string) =>
      untilAnswered(() => send(key, signal), {
        patienceMs: PATIENCE_MS,
        onWaiting: () => this.store.setState({ waiting: true }),
        signal,
      });
    try {
      // Stopping does not wait for a save that a poor connection holds up.
      if (!(await orStopped(flush(), signal))) {
        this.fail({ kind: "unsaved" });
        return null;
      }
      signal.throwIfAborted();
      const what = asked();
      const again = this.#pending?.asked === what;
      let answer = await answered(this.#keyFor(what));
      if (again && spent?.(answer) === true) {
        this.#pending = null;
        answer = await answered(this.#keyFor(what));
      }
      this.#pending = null;
      return answer;
    } catch (error) {
      if (isAbortError(error)) return null;
      const why = askFailureOf(error);
      if (why.kind !== "failed" && !isStillAtWork(error)) this.#pending = null;
      this.fail(why);
      return null;
    } finally {
      this.store.setState({ busy: false });
    }
  };

  /** Stops waiting. What was asked for may still be made; asking the same again is handed it. */
  stop = () => this.#stopping?.abort();

  fail = (failure: AskFailure) => this.store.setState({ failure });

  /** The student has moved on from the failure. */
  clear = () => this.store.setState({ failure: null });

  /** The key is kept while the answer may still be coming or was lost on its way. */
  #keyFor(asked: string): string {
    if (this.#pending?.asked !== asked) this.#pending = { asked, key: crypto.randomUUID() };
    return this.#pending.key;
  }
}

function orStopped<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const stopped = () => reject(signal.reason);
    signal.addEventListener("abort", stopped, { once: true });
    void work.then(resolve, reject).finally(() => signal.removeEventListener("abort", stopped));
  });
}

const perAccount = new WeakMap<QueryClient, Map<string, Asking>>();

function askingFor(queryClient: QueryClient, auth: Auth, subject: string): Asking {
  let all = perAccount.get(queryClient);
  if (all === undefined) {
    const created = new Map<string, Asking>();
    all = created;
    perAccount.set(queryClient, created);
    const forget = auth.onSignOut(() => {
      forget();
      for (const asking of created.values()) asking.stop();
      perAccount.delete(queryClient);
    });
  }
  const known = all.get(subject);
  if (known !== undefined) return known;
  const asking = new Asking();
  all.set(subject, asking);
  return asking;
}

/**
 * Asking Eulen about a document, a suggestion or feedback alike (32-writer.md §4.3, §4.8): the document
 * is saved first, then one request is sent until its answer is there (`untilAnswered`). It belongs to
 * the signed-in account and the document rather than to the panel that asked, so closing the panel,
 * the editing area starting afresh and leaving the document neither lose it nor pay for it twice.
 */
export function useAsking(what: "suggestion" | "feedback", documentId: string) {
  const asking = askingFor(useQueryClient(), useAuth(), `${what}:${documentId}`);
  const { run, stop, fail, clear } = asking;
  return { ...useStore(asking.store), run, stop, fail, clear };
}
