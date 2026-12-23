import {
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
import { useCallback, useEffect, useRef } from "react";
import { useIntl } from "react-intl";
import { toast } from "../../components/toast/toast";
import { USAGE_KEY } from "../capabilities/queries";
import { ApiError, useApiClient } from "../../lib/api";
import type { Locale } from "../../lib/i18n/locales";
import type { MessageId } from "../../lib/i18n/messages";
import { setAccountReduceMotion } from "../../lib/motion/preference";
import { setAccountSoundsEnabled } from "../../lib/sound/preference";
import { setAccountLocale } from "../../lib/i18n/preference";
import {
  type AccountPreference,
  type AccountPreferenceValue,
  fetchMe,
  type Me,
  type PreferenceName,
  updateAccountPreference,
  updateLanguage,
  updatePreference,
} from "./api";

/** The signed-in account's place in the query cache, which every module showing it reads and updates. */
export const ME_KEY = ["me"] as const;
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

/**
 * The account's language, known and being written, per connection: the same rules as the switches'
 * ledger above, for `preferred_language`.
 */
interface LanguageLedger {
  confirmed: Locale | null;
  pending: number;
  latest: number;
  signedOut: boolean;
}

const languageLedgers = new WeakMap<QueryClient, LanguageLedger>();

function languageLedgerOf(queryClient: QueryClient): LanguageLedger {
  let ledger = languageLedgers.get(queryClient);
  if (ledger === undefined) {
    ledger = { confirmed: null, pending: 0, latest: 0, signedOut: false };
    languageLedgers.set(queryClient, ledger);
  }
  return ledger;
}

const LANGUAGE_TOAST = "preferences.language";

/**
 * The preferences the backend acts on (`AccountPreference`), known and being written, per connection:
 * the value the backend last confirmed for each, the latest write's number, and the choice that write
 * carries until it settles. The choices are shown in the account as cached, so every answer that
 * replaces the cached account keeps them (`settle`).
 */
interface AccountLedger {
  confirmed: Partial<Pick<Me, AccountPreference>>;
  latest: Partial<Record<AccountPreference, number>>;
  chosen: Partial<Pick<Me, AccountPreference>>;
  writes: number;
}

const accountLedgers = new WeakMap<QueryClient, AccountLedger>();

function accountLedgerOf(queryClient: QueryClient): AccountLedger {
  let ledger = accountLedgers.get(queryClient);
  if (ledger === undefined) {
    ledger = { confirmed: {}, latest: {}, chosen: {}, writes: 0 };
    accountLedgers.set(queryClient, ledger);
  }
  return ledger;
}

/**
 * Cancels the reads of the account still on their way when a write's answer arrives. `onMutate`
 * cancels those already on their way when the write starts, but a read can start after that (a
 * screen mounting in the language just chosen reads the account afresh) and be answered from before
 * the write: landing after the write's answer, it would put back what the student just changed, with
 * no write left pending to stop it. A read that starts after the answer is cached is the account as it
 * now is.
 */
function cancelEarlierReads(queryClient: QueryClient): Promise<void> {
  return queryClient.cancelQueries({ queryKey: ME_KEY });
}

/**
 * Caches the account a write answered with. The answer describes the account as that write left it, so
 * a choice made after it and still being saved is kept over it.
 */
function settle(queryClient: QueryClient, me: Me): void {
  queryClient.setQueryData<Me>(ME_KEY, { ...me, ...accountLedgerOf(queryClient).chosen });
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

/**
 * Makes the signed-in account's language the interface's (`lib/i18n/preference.ts`): the backend
 * writes every email and message in it, so the screens follow it too. Mount it once for as long as an
 * account is signed in, in the app; unmounting it, at sign-out, gives the language back to the device.
 * A language with a write in flight keeps the one the student just chose until that write settles.
 */
export function useAccountLanguage(): void {
  const queryClient = useQueryClient();
  const { data } = useMe();

  useEffect(() => {
    if (data === undefined) return;
    const ledger = languageLedgerOf(queryClient);
    if (ledger.pending > 0) return;
    ledger.confirmed = data.preferred_language;
    setAccountLocale(data.preferred_language);
  }, [data, queryClient]);

  useEffect(() => {
    const ledger = languageLedgerOf(queryClient);
    ledger.signedOut = false;
    return () => {
      ledger.signedOut = true;
      setAccountLocale(null);
      toast.dismiss(LANGUAGE_TOAST);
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
 * The toast's next step, by what went wrong. The backend's own message is used when it sent one
 * (`components/Toast.md` §Copy), in the language the backend says it wrote it in: the account's, or
 * the request's `Accept-Language` before the account is known (`eulen-backend`
 * `eulen/accounts/errors.py`, `handle_api_error`), which can differ from the interface's. Where the
 * response named no language, the message resolves its own direction. Otherwise the catalog's copy,
 * by cause, in the interface's language.
 */
function failureDescription(
  error: unknown,
  t: (id: MessageId) => string,
): { description: string; descriptionLanguage?: Locale } {
  if (error instanceof ApiError) {
    if (error.serverMessage !== null) {
      return {
        description: error.serverMessage,
        ...(error.serverMessageLanguage === null
          ? {}
          : { descriptionLanguage: error.serverMessageLanguage }),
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
    // A read of the account already on its way may answer from before this write and land after it:
    // cancelled, so its copy never replaces the one this write returns.
    onMutate: () => queryClient.cancelQueries({ queryKey: ME_KEY }),
    onSuccess: async (me, write) => {
      await cancelEarlierReads(queryClient);
      const ledger = ledgerOf(queryClient);
      ledger.pending[write.name] -= 1;
      ledger.confirmed[write.name] = me[write.name];
      if (ledger.signedOut) return;
      // The answer is the account as it now is, so later reads compare against it.
      settle(queryClient, me);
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

/** The language toast's next step, by what went wrong, in the words of `failureDescription`. */
function languageFailureDescription(
  error: unknown,
  t: (id: MessageId) => string,
): { description: string; descriptionLanguage?: Locale } {
  if (error instanceof ApiError) {
    if (error.serverMessage !== null) {
      return {
        description: error.serverMessage,
        ...(error.serverMessageLanguage === null
          ? {}
          : { descriptionLanguage: error.serverMessageLanguage }),
      };
    }
    if (error.kind === "signed_out")
      return { description: t("preferences.failed.language.signedOut") };
    if (error.kind === "network" || error.kind === "timeout") {
      return { description: t("preferences.failed.language.connection") };
    }
    if (error.retryable) return { description: t("preferences.failed.language.later") };
  }
  return { description: t("preferences.failed.language.unexpected") };
}

/**
 * Changes the account's language. The interface switches at once and the choice is saved in the
 * background, as the switches are (`useSetPreference`): the last choice wins, a write that fails puts
 * the language back to the one the backend last confirmed and says so in a toast, with "Try again" when
 * repeating can help and the reference ID (D9).
 */
export function useSetLanguage(): (language: Locale) => void {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const intl = useIntl();
  const t = (id: MessageId) => intl.formatMessage({ id });

  const { mutate } = useMutation({
    mutationKey: ["preferences", "language"],
    scope: { id: "preferences" },
    networkMode: "always",
    mutationFn: (write: { language: Locale; id: number; idempotencyKey: string }) =>
      updateLanguage(client, write.language, write.idempotencyKey),
    // A read of the account already on its way may answer from before this write and land after it:
    // cancelled, so its copy never replaces the one this write returns.
    onMutate: () => queryClient.cancelQueries({ queryKey: ME_KEY }),
    onSuccess: async (me, write) => {
      await cancelEarlierReads(queryClient);
      const ledger = languageLedgerOf(queryClient);
      ledger.pending -= 1;
      ledger.confirmed = me.preferred_language;
      if (ledger.signedOut) return;
      settle(queryClient, me);
      if (ledger.latest !== write.id) return;
      setAccountLocale(me.preferred_language);
      toast.update(LANGUAGE_TOAST, { status: "success", title: t("preferences.saved.language") });
    },
    onError: (error, write) => {
      const ledger = languageLedgerOf(queryClient);
      ledger.pending -= 1;
      if (ledger.signedOut || ledger.latest !== write.id) return;
      setAccountLocale(ledger.confirmed);
      const repeatable =
        error instanceof ApiError && error.kind !== "signed_out" && error.retryable;
      const correlationId = error instanceof ApiError ? error.correlationId : null;
      toast({
        id: LANGUAGE_TOAST,
        status: "failure",
        title: t("preferences.failed.language"),
        ...languageFailureDescription(error, t),
        ...(repeatable
          ? {
              action: {
                label: t("preferences.failed.retry"),
                onAction: () => set(write.language),
              },
            }
          : {}),
        ...(correlationId === null ? {} : { referenceId: correlationId }),
      });
    },
  });

  const set = useCallback(
    (language: Locale) => {
      const ledger = languageLedgerOf(queryClient);
      if (ledger.signedOut) return;
      ledger.latest += 1;
      ledger.pending += 1;
      setAccountLocale(language);
      mutate({ language, id: ledger.latest, idempotencyKey: crypto.randomUUID() });
    },
    [mutate, queryClient],
  );
  return set;
}

/** Each preference's words when it is saved or refused. */
const ACCOUNT_COPY: Record<AccountPreference, { saved: MessageId; failed: MessageId }> = {
  reasoning_default: {
    saved: "preferences.saved.reasoning",
    failed: "preferences.failed.reasoning",
  },
  council_reasoning_default: {
    saved: "preferences.saved.councilReasoning",
    failed: "preferences.failed.councilReasoning",
  },
  web_search_enabled: {
    saved: "preferences.saved.webSearch",
    failed: "preferences.failed.webSearch",
  },
  timezone: { saved: "preferences.saved.timezone", failed: "preferences.failed.timezone" },
  auto_resume: {
    saved: "preferences.saved.autoResume",
    failed: "preferences.failed.autoResume",
  },
  study_reminder_time: {
    saved: "preferences.saved.studyReminder",
    failed: "preferences.failed.studyReminder",
  },
};

/**
 * Changes one of the account's preferences the backend acts on (`AccountPreference`). The choice shows
 * at once, in the account as cached, and is saved in the background, as the other preferences are:
 * writes run in order so the last choice is the one kept. Only the latest write's outcome changes what
 * is shown: if it fails, the preference goes back to what the backend last confirmed (never to an
 * earlier choice that was not saved) and a toast says so, with "Try again" when repeating can help and
 * the reference ID (D9); an earlier write that fails leaves the latest choice, still being saved, alone.
 * A later save of the same preference turns its failure toast into a success in place.
 */
export function useSetAccountPreference<Name extends AccountPreference>(
  name: Name,
): (value: AccountPreferenceValue<Name>) => void {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const intl = useIntl();
  const t = (id: MessageId) => intl.formatMessage({ id });
  const toastKey = `preferences-${name}`;
  type Value = AccountPreferenceValue<Name>;

  const { mutate } = useMutation({
    mutationKey: ["preferences", name],
    scope: { id: "preferences" },
    networkMode: "always",
    mutationFn: (write: { value: Value; id: number; idempotencyKey: string }) =>
      updateAccountPreference(client, name, write.value, write.idempotencyKey),
    // A read of the account already on its way may answer from before this write and land after it:
    // cancelled, so its copy never replaces the one this write returns.
    onMutate: () => queryClient.cancelQueries({ queryKey: ME_KEY }),
    onSuccess: async (me, write) => {
      await cancelEarlierReads(queryClient);
      const ledger = accountLedgerOf(queryClient);
      ledger.confirmed[name] = me[name];
      const latest = ledger.latest[name] === write.id;
      if (latest) delete ledger.chosen[name];
      settle(queryClient, me);
      // Whether a message sent now is answered now depends on how much it thinks and on whether it waits
      // for a reset (`Usage.message_block`).
      if (name === "reasoning_default" || name === "auto_resume") {
        void queryClient.invalidateQueries({ queryKey: USAGE_KEY });
      }
      if (latest) toast.update(toastKey, { status: "success", title: t(ACCOUNT_COPY[name].saved) });
    },
    onError: (error, write) => {
      const ledger = accountLedgerOf(queryClient);
      // A later choice is still being saved: its own outcome decides what shows.
      if (ledger.latest[name] !== write.id) return;
      delete ledger.chosen[name];
      const current = queryClient.getQueryData<Me>(ME_KEY);
      if (current !== undefined) {
        queryClient.setQueryData<Me>(ME_KEY, {
          ...current,
          // `set` records it before the first write, so it is always known here; null is a value.
          [name]: name in ledger.confirmed ? ledger.confirmed[name] : current[name],
        });
      }
      const repeatable =
        error instanceof ApiError && error.kind !== "signed_out" && error.retryable;
      const correlationId = error instanceof ApiError ? error.correlationId : null;
      toast({
        id: toastKey,
        status: "failure",
        title: t(ACCOUNT_COPY[name].failed),
        ...failureDescription(error, t),
        ...(repeatable
          ? {
              action: {
                label: t("preferences.failed.retry"),
                onAction: () => set(write.value),
              },
            }
          : {}),
        ...(correlationId === null ? {} : { referenceId: correlationId }),
      });
    },
  });

  const set = useCallback(
    (value: Value) => {
      const current = queryClient.getQueryData<Me>(ME_KEY);
      if (current === undefined) return;
      const ledger = accountLedgerOf(queryClient);
      // With no write of it in flight, the account as cached is what the backend last said.
      if (!(name in ledger.chosen)) ledger.confirmed[name] = current[name];
      ledger.writes += 1;
      const id = ledger.writes;
      ledger.latest[name] = id;
      ledger.chosen = { ...ledger.chosen, [name]: value };
      queryClient.setQueryData<Me>(ME_KEY, { ...current, [name]: value });
      mutate({ value, id, idempotencyKey: crypto.randomUUID() });
    },
    [mutate, queryClient, name],
  );
  return set;
}

/** Changes how much Eulen thinks first, by default (`reasoning_default`): the composer's Thinking. */
export function useSetReasoningDefault(): (level: string) => void {
  return useSetAccountPreference("reasoning_default");
}

/**
 * Keeps the account's time zone known (23-settings-account.md §5, S11): when the backend has none, this
 * device's is saved once, in the background, so tasks and streak days are counted in the student's
 * day. After that only the student changes it (Settings), so a week away does not move deadlines.
 */
export function useAccountTimeZone(): void {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const { data } = useMe();
  const asked = useRef(false);
  useEffect(() => {
    if (data === undefined || data.timezone !== null || asked.current) return;
    const zone = deviceTimeZone();
    if (zone === null) return;
    asked.current = true;
    // Nobody asked for this, so a failure says nothing: the API client logs it, and the next session
    // tries again. It runs outside the preferences' ordered writes, so its answer may describe the
    // account as it was before a change made meanwhile: only the time zone is taken from it.
    updateAccountPreference(client, "timezone", zone, crypto.randomUUID()).then(
      (me) =>
        queryClient.setQueryData<Me>(ME_KEY, (current) =>
          current === undefined ? me : { ...current, timezone: me.timezone },
        ),
      () => undefined,
    );
  }, [data, client, queryClient]);
}

/** This device's IANA time zone, or null where the browser does not name one. */
export function deviceTimeZone(): string | null {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return typeof zone === "string" && zone !== "" ? zone : null;
}
