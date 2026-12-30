import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { useStore } from "zustand";
import { createStore, type StoreApi } from "zustand/vanilla";
import {
  ApiError,
  type ApiClient,
  isAbortError,
  isStillAtWork,
  untilAnswered,
  useApiClient,
} from "../../lib/api";
import { type Auth, useAuth } from "../../lib/auth";
import { logger } from "../../lib/log/log";
import { type CardSet, generateSet, type GenerateRequest } from "./api";
import { refreshCards } from "./queries";

/**
 * Sets being made from the student's material (28-flashcards-architecture.md §9; 29-flashcards.md §4.3,
 * §5). Making one is a single model call that can take longer than one request's time limit, so it is
 * sent with one `Idempotency-Key` and sent again, with the same key, while the backend says it is still
 * at work (a timeout on our side, `too_many_actions` on its: the claim it holds on that key). Every
 * repeat is free: the backend either hands back the set the first request made or says it is not done
 * yet (`cards_router.generate_card_set`). Nothing here cancels a making: the backend would finish and
 * charge for it anyway (F13). It belongs to one signed-in account, keeps going while the student uses
 * the rest of Eulen, and stops on sign-out.
 */

const log = logger("cards");

/** How long the app keeps asking about one making: the backend's own claim on it (`CLAIM_LEASE`). */
export const MAKING_PATIENCE_MS = 65 * 60_000;

export type MakingStatus = "making" | "failed" | "ready";

export interface Making {
  localId: string;
  request: GenerateRequest;
  /** The source as the student knows it, for the status line. */
  sourceLabel: string;
  status: MakingStatus;
  failure: unknown;
  set: CardSet | null;
}

interface State {
  makings: readonly Making[];
}

export interface Settled {
  /** The set is ready. */
  onReady: (set: CardSet) => void;
  /** It could not be made: the backend refused, or it stayed unreachable. */
  onFailed: (failure: unknown) => void;
}

export interface Makings {
  store: StoreApi<State>;
  make(request: GenerateRequest, sourceLabel: string, settled: Settled): string;
  /** Sends a failed making again with the same key: still never a second set. */
  retry(localId: string, settled: Settled): void;
  /** Forgets a settled making. */
  dismiss(localId: string): void;
  dispose(): void;
}

/** Whether a set may still be on its way. Making one goes on in the background, so it outlasts a lost connection. */
export function stillMaking(error: unknown): boolean {
  return isStillAtWork(error) || (error instanceof ApiError && error.kind === "network");
}

export function createMakings({
  client,
  queryClient,
  now = () => Date.now(),
}: {
  client: ApiClient;
  queryClient: QueryClient;
  now?: () => number;
}): Makings {
  const store = createStore<State>(() => ({ makings: [] }));
  const keys = new Map<string, string>();
  const controller = new AbortController();

  const write = (localId: string, change: Partial<Making>) =>
    store.setState(({ makings }) => ({
      makings: makings.map((each) => (each.localId === localId ? { ...each, ...change } : each)),
    }));

  const run = async (localId: string, settled: Settled) => {
    const making = store.getState().makings.find((each) => each.localId === localId);
    const key = keys.get(localId);
    if (making === undefined || key === undefined) return;
    write(localId, { status: "making", failure: null });
    try {
      const set = await untilAnswered(
        () => generateSet(client, making.request, key, controller.signal),
        {
          patienceMs: MAKING_PATIENCE_MS,
          stillAtWork: stillMaking,
          signal: controller.signal,
          now,
        },
      );
      write(localId, { status: "ready", set });
      void refreshCards(queryClient);
      settled.onReady(set);
    } catch (error) {
      if (isAbortError(error) || controller.signal.aborted) return;
      log.warn("A set could not be made: {error}", { error });
      write(localId, { status: "failed", failure: error });
      settled.onFailed(error);
    }
  };

  return {
    store,
    make(request, sourceLabel, settled) {
      const localId = crypto.randomUUID();
      keys.set(localId, crypto.randomUUID());
      store.setState(({ makings }) => ({
        makings: [
          ...makings,
          { localId, request, sourceLabel, status: "making", failure: null, set: null },
        ],
      }));
      void run(localId, settled);
      return localId;
    },
    retry(localId, settled) {
      void run(localId, settled);
    },
    dismiss(localId) {
      keys.delete(localId);
      store.setState(({ makings }) => ({
        makings: makings.filter((each) => each.localId !== localId),
      }));
    },
    dispose() {
      controller.abort();
      keys.clear();
      store.setState({ makings: [] });
    },
  };
}

const perAccount = new WeakMap<QueryClient, Makings>();

function makingsFor(queryClient: QueryClient, client: ApiClient, auth: Auth): Makings {
  const known = perAccount.get(queryClient);
  if (known !== undefined) return known;
  const makings = createMakings({ client, queryClient });
  perAccount.set(queryClient, makings);
  const stop = auth.onSignOut(() => {
    stop();
    makings.dispose();
    perAccount.delete(queryClient);
  });
  return makings;
}

/** The account's sets on their way. */
export function useMakings(): Makings {
  const queryClient = useQueryClient();
  const client = useApiClient();
  const auth = useAuth();
  return makingsFor(queryClient, client, auth);
}

export function useMakingList(makings: Makings): readonly Making[] {
  return useStore(makings.store, (state) => state.makings);
}
