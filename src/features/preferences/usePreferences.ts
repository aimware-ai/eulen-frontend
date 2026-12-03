import {
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
import { useCallback, useEffect } from "react";
import { useIntl } from "react-intl";
import { toast } from "../../components/toast/toast";
import { ApiError, useApiClient } from "../../lib/api";
import type { Locale } from "../../lib/i18n/locales";
import type { MessageId } from "../../lib/i18n/messages";
import { setAccountReduceMotion } from "../../lib/motion/preference";
import { setAccountSoundsEnabled } from "../../lib/sound/preference";
import { fetchMe, type Me, type PreferenceName, updatePreference } from "./api";

const ME_KEY = ["me"] as const;
const WRITE_KEY = ["preferences", "write"] as const;

/** Where each preference takes effect: the setting module that the whole app reads. */
const APPLY: Record<PreferenceName, (value: boolean | null) => void> = {
  sounds_enabled: setAccountSoundsEnabled,
  reduce_motion: setAccountReduceMotion,
};

const NAMES: readonly PreferenceName[] = ["sounds_enabled", "reduce_motion"];

const COPY: Record<PreferenceName, { failed: MessageId; saved: MessageId }> = {
  sounds_enabled: { failed: "preferences.failed.sounds", saved: "preferences.saved.sounds" },
  reduce_motion: {
    failed: "preferences.failed.reduceMotion",
    saved: "preferences.saved.reduceMotion",
  },
};

/** One failure toast per preference: a repeat updates it, a later save turns it into a success (D9). */
function toastId(name: PreferenceName): string {
  return `preferences.${name}`;
}

/**
 * What the account's preferences are known to be, per connection (one query cache): the value the
 * backend last confirmed, the writes still in flight, and the latest write, whose outcome alone may
 * change what applies (an older write settling late must not undo a newer choice). After sign-out
 * (`signedOut`), nothing more is written, and a write that settles late changes nothing and shows
 * nothing.
 */
interface Ledger {
  confirmed: Partial<Record<PreferenceName, boolean>>;
  pending: Record<PreferenceName, number>;
  latest: Record<PreferenceName, number>;
  writes: number;
  signedOut: boolean;
}

const ledgers = new WeakMap<QueryClient, Ledger>();

function ledgerOf(queryClient: QueryClient): Ledger {
  let ledger = ledgers.get(queryClient);
  if (ledger === undefined) {
    ledger = {
      confirmed: {},
      pending: { sounds_enabled: 0, reduce_motion: 0 },
      latest: { sounds_enabled: 0, reduce_motion: 0 },
      writes: 0,
      signedOut: false,
    };
    ledgers.set(queryClient, ledger);
  }
  return ledger;
}

/** The signed-in account, from `GET /v1/me`, shared by every caller through the query cache. */
export function useMe(): UseQueryResult<Me> {
  const client = useApiClient();
  return useQuery({
    queryKey: ME_KEY,
    queryFn: ({ signal }) => fetchMe(client, signal),
  });
}

/**
 * Hands the signed-in account's preferences to the setting modules, so they apply on this device in
 * place of its own values (09-motion.md §5, 15-sound.md §6). Mount it once for as long as an account is
 * signed in; unmounting it, at sign-out, gives control back to the device values and closes any of
 * this feature's failure toasts. A preference with a write in flight keeps the value the student just
 * chose until that write settles.
 */
export function useAccountPreferences(): void {
  const queryClient = useQueryClient();
  const { data } = useMe();

  useEffect(() => {
    if (data === undefined) return;
    const ledger = ledgerOf(queryClient);
    for (const name of NAMES) {
      // An answer that crossed a write in flight may predate it: the write's own outcome decides.
      if (ledger.pending[name] > 0) continue;
      ledger.confirmed[name] = data[name];
      APPLY[name](data[name]);
    }
  }, [data, queryClient]);

  useEffect(() => {
    const ledger = ledgerOf(queryClient);
    ledger.signedOut = false;
    return () => {
      ledger.signedOut = true;
      for (const name of NAMES) {
        APPLY[name](null);
        toast.dismiss(toastId(name));
      }
    };
  }, [queryClient]);
}

interface Write {
  name: PreferenceName;
  value: boolean;
  /** This write's number in the ledger. */
  id: number;
  idempotencyKey: string;
}

/**
 * The language of a message the backend wrote. It writes each one whole in English or in Arabic: in
 * the account's `preferred_language` once the account is known, or by `Accept-Language` before that
 * (`eulen-backend` `eulen/accounts/errors.py`, `handle_api_error`), so it can differ from the
 * interface's. It does not say which, so it is read from the words: Arabic letters mean Arabic.
 */
function languageOfServerMessage(message: string): Locale {
  return /[؀-ۿ]/u.test(message) ? "ar" : "en";
}

/**
 * The toast's next step, by what went wrong. The backend's own message is used when it sent one
 * (`components/Toast.md` §Copy), with its language; otherwise the catalog's, by cause, in the
 * interface's language.
 */
function failureDescription(
  error: unknown,
  t: (id: MessageId) => string,
): { description: string; descriptionLanguage?: Locale } {
  if (error instanceof ApiError) {
    if (error.serverMessage !== null) {
      return {
        description: error.serverMessage,
        descriptionLanguage: languageOfServerMessage(error.serverMessage),
      };
    }
    if (error.kind === "signed_out") return { description: t("preferences.failed.signedOut") };
    if (error.kind === "network" || error.kind === "timeout") {
      return { description: t("preferences.failed.connection") };
    }
    if (error.retryable) return { description: t("preferences.failed.later") };
  }
  return { description: t("preferences.failed.unexpected") };
}

/**
 * Changes one of the account's preferences. The change applies at once, as a switch does, and is saved
 * in the background: optimistic, because the write rarely fails and is cheap to undo. Writes run one
 * at a time in the order they were made, so the last choice is the one the backend keeps, and each
 * runs whether or not the device reports a connection, so a write made offline fails and is undone
 * rather than waiting unseen. Each is retried by the API client's rules; if it still fails, the
 * preference goes back to the value the backend last confirmed (the device's value if none is known
 * yet) and a failure toast says so, with a next step, a "Try again" that repeats the same choice when
 * repeating can help, and the reference ID (D9). A repeat of the failure updates that toast, and a later
 * save of the same preference turns it into a success in place.
 */
export function useSetPreference(): (name: PreferenceName, value: boolean) => void {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const intl = useIntl();
  const t = (id: MessageId) => intl.formatMessage({ id });

  const { mutate } = useMutation({
    mutationKey: WRITE_KEY,
    scope: { id: "preferences" },
    networkMode: "always",
    mutationFn: (write: Write) =>
      updatePreference(client, write.name, write.value, write.idempotencyKey),
    onSuccess: (me, write) => {
      const ledger = ledgerOf(queryClient);
      ledger.pending[write.name] -= 1;
      ledger.confirmed[write.name] = me[write.name];
      if (ledger.signedOut) return;
      // The answer is the account as it now is, so later reads compare against it.
      queryClient.setQueryData(ME_KEY, me);
      if (ledger.latest[write.name] !== write.id) return;
      APPLY[write.name](me[write.name]);
      // Turns this preference's failure toast into a success in place, if one is open; Base UI ignores
      // an update to a toast that is not on screen, so nothing appears otherwise.
      toast.update(toastId(write.name), { status: "success", title: t(COPY[write.name].saved) });
    },
    onError: (error, write) => {
      // The API client has already logged the failure, with its reference (`client.ts`).
      const ledger = ledgerOf(queryClient);
      ledger.pending[write.name] -= 1;
      if (ledger.signedOut || ledger.latest[write.name] !== write.id) return;
      APPLY[write.name](ledger.confirmed[write.name] ?? null);
      const repeatable =
        error instanceof ApiError && error.kind !== "signed_out" && error.retryable;
      const correlationId = error instanceof ApiError ? error.correlationId : null;
      toast({
        id: toastId(write.name),
        status: "failure",
        title: t(COPY[write.name].failed),
        ...failureDescription(error, t),
        ...(repeatable
          ? {
              action: {
                label: t("preferences.failed.retry"),
                onAction: () => set(write.name, write.value),
              },
            }
          : {}),
        ...(correlationId === null ? {} : { referenceId: correlationId }),
      });
    },
  });

  const set = useCallback(
    (name: PreferenceName, value: boolean) => {
      const ledger = ledgerOf(queryClient);
      if (ledger.signedOut) return;
      ledger.writes += 1;
      const id = ledger.writes;
      ledger.latest[name] = id;
      ledger.pending[name] += 1;
      APPLY[name](value);
      mutate({ name, value, id, idempotencyKey: crypto.randomUUID() });
    },
    [mutate, queryClient],
  );
  return set;
}
