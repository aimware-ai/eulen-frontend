import { useRef, useState } from "react";
import { isAbortError, isStillAtWork, untilAnswered } from "../../lib/api";
import { type AskFailure, askFailureOf } from "./failures";

/** How long the app keeps asking for one answer before it says there is none yet. */
const PATIENCE_MS = 10 * 60_000;

/**
 * Asking Eulen about a document, a suggestion or feedback alike (32-writer.md §4.3, §4.8): the document
 * is saved first, then one request is sent until its answer is there (`untilAnswered`). Its key is kept
 * while the answer may still be coming or was lost on its way, so asking the same again is handed what
 * the first made; once the backend refuses it, or the student asks something else, the key is spent.
 */
export function useAsking() {
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [failure, setFailure] = useState<AskFailure | null>(null);
  const pending = useRef<{ asked: string; key: string } | null>(null);
  const stopping = useRef<AbortController | null>(null);

  /** Resolves with the answer, or with null where there is none and `failure` says why. */
  const run = async <T>({
    flush,
    asked,
    send,
  }: {
    flush: () => Promise<boolean>;
    /** What is asked, whole: the same twice is one request. Read once the document is saved. */
    asked: () => string;
    send: (key: string, signal: AbortSignal) => Promise<T>;
  }): Promise<T | null> => {
    const controller = new AbortController();
    stopping.current = controller;
    setBusy(true);
    setWaiting(false);
    setFailure(null);
    try {
      if (!(await flush())) {
        setFailure({ kind: "unsaved" });
        return null;
      }
      controller.signal.throwIfAborted();
      const what = asked();
      if (pending.current?.asked !== what) {
        pending.current = { asked: what, key: crypto.randomUUID() };
      }
      const { key } = pending.current;
      const answer = await untilAnswered(() => send(key, controller.signal), {
        patienceMs: PATIENCE_MS,
        onWaiting: () => setWaiting(true),
        signal: controller.signal,
      });
      pending.current = null;
      return answer;
    } catch (error) {
      if (isAbortError(error)) return null;
      const why = askFailureOf(error);
      if (why.kind !== "failed" && !isStillAtWork(error)) pending.current = null;
      setFailure(why);
      return null;
    } finally {
      setBusy(false);
    }
  };

  return {
    busy,
    /** Whether the answer has already been asked for again: it is taking longer, or waiting its turn. */
    waiting,
    failure,
    setFailure,
    run,
    /** Stops waiting. What was asked for may still be made; asking the same again is handed it. */
    stop: () => stopping.current?.abort(),
  };
}
