import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { useStore } from "zustand";
import { createStore, type StoreApi } from "zustand/vanilla";
import { isAbortError, isStillAtWork, untilAnswered } from "../../lib/api";
import { type Auth, useAuth } from "../../lib/auth";
import { type AskFailure, askFailureOf } from "./failures";
import type { LibraryChoice } from "./LibraryPicker";

/** How long the app keeps asking for one answer before it says there is none yet. */
const PATIENCE_MS = 10 * 60_000;

/** Feedback as it was asked for, so its form shows it again wherever the student comes back to it. */
export interface FeedbackForm {
  instructions: string;
  rubric: LibraryChoice | null;
  /** The newest feedback there was then: once there is a newer one, how this ask went is old news. */
  newest: string | null;
}

interface AskState {
  busy: boolean;
  /** The answer has already been asked for again: it is taking longer, or waiting its turn. */
  waiting: boolean;
  failure: AskFailure | null;
  /** The feedback asked for, until it is there. */
  form: FeedbackForm | null;
}

interface Ask<T> {
  flush: () => Promise<boolean>;
  /** What is asked, whole: the same twice is one request. Read once the document is saved. */
  asked: () => string;
  send: (key: string, signal: AbortSignal) => Promise<T>;
  /** Whether an answer kept from an earlier ask is used up, so asking again means a new one. */
  spent?: (answer: T) => boolean;
  form?: FeedbackForm;
}

/** One thing asked of Eulen about one document, one request at a time. */
class Asking {
  readonly store: StoreApi<AskState> = createStore<AskState>(() => ({
    busy: false,
    waiting: false,
    failure: null,
    form: null,
  }));
  #pending: { asked: string; key: string } | null = null;
  #stopping: AbortController | null = null;

  /**
   * Resolves with the answer, or with null where there is none: `failure` says why, unless it was
   * stopped or one is already being asked for.
   */
  run = async <T>({ flush, asked, send, spent, form }: Ask<T>): Promise<T | null> => {
    if (this.store.getState().busy) return null;
    const controller = new AbortController();
    const { signal } = controller;
    this.#stopping = controller;
    this.store.setState({ busy: true, waiting: false, failure: null, form: form ?? null });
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
      const anew = () => {
        this.#pending = null;
        return answered(this.#keyFor(what));
      };
      const answer = await answered(this.#keyFor(what)).then(
        (kept) => (again && spent?.(kept) === true ? anew() : kept),
        (error: unknown) => {
          // What an earlier ask came to, handed back: asked for again, it is tried again.
          if (again && isRefusal(error)) return anew();
          throw error;
        },
      );
      // An answer already on its way when this was stopped: whoever waited may have signed out.
      signal.throwIfAborted();
      this.#pending = null;
      this.store.setState({ form: null });
      return answer;
    } catch (error) {
      if (isAbortError(error)) return null;
      // A refusal while the first request is still being answered is not that request's: its key stays.
      if (isRefusal(error) && !this.store.getState().waiting) this.#pending = null;
      this.fail(askFailureOf(error));
      return null;
    } finally {
      this.store.setState({ busy: false });
    }
  };

  /** Stops waiting. What was asked for may still be made; asking the same again is handed it. */
  stop = () => this.#stopping?.abort();

  fail = (failure: AskFailure) => this.store.setState({ failure });

  /** The student has moved on from the failure. */
  clear = () => this.store.setState({ failure: null, form: null });

  /** The key is kept while the answer may still be coming or was lost on its way. */
  #keyFor(asked: string): string {
    if (this.#pending?.asked !== asked) this.#pending = { asked, key: crypto.randomUUID() };
    return this.#pending.key;
  }
}

/** Whether the backend answered, and with a no: neither lost on its way nor still being made. */
function isRefusal(error: unknown): boolean {
  return !isAbortError(error) && !isStillAtWork(error) && askFailureOf(error).kind !== "failed";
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
  return {
    ...useStore(asking.store),
    /** Whether one is being asked for at this moment, for work that has waited since it was drawn. */
    isBusy: () => asking.store.getState().busy,
    /** Whether the last one failed, likewise; being stopped is no failure. */
    hasFailed: () => asking.store.getState().failure !== null,
    run,
    stop,
    fail,
    clear,
  };
}
