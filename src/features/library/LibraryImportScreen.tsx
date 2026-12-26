import { useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { ArrowLeft, FileUp } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { formatFileSize } from "../../components/attachment";
import { Banner } from "../../components/banner";
import { Button, ButtonLink } from "../../components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "../../components/card";
import { Placeholder } from "../../components/placeholder";
import { Spinner } from "../../components/spinner/Spinner";
import { StateMessage } from "../../components/state-message";
import { toast } from "../../components/toast/toast";
import { ApiError, isAbortError, readFailure, useApiClient } from "../../lib/api";
import { cue } from "../../lib/sound/sound";
import { hashFile } from "../attachments/hash";
import { useRouterAnchor } from "../chat/anchor";
import { failureToast } from "../chat/failures";
import {
  completeManager,
  type ConnectedVendor,
  connectManager,
  disconnectManager,
  fetchFileImport,
  type FileImport,
  openFileImport,
  syncManager,
  type VendorView,
} from "./api";
import type { MessageId } from "./messages";
import { MANAGERS_KEY, refreshLibrary, useLibraryCapabilities, useManagers } from "./queries";
import { isolate } from "../../lib/i18n/isolate";
import type { ImportSearch } from "./search";
import { ReferenceLookup } from "./ReferenceLookup";
import { LibraryI18n } from "./LibraryI18n";
import "./library.css";

/** Vendor names are names, never translated (26-library.md §9). */
const VENDOR_NAMES: Readonly<Record<string, string>> = {
  zotero: "Zotero",
  mendeley: "Mendeley",
  endnote: "EndNote",
};

/** How long a sync is watched before the page says it is still going (26-library.md §5). */
const SYNC_WATCH_MS = 10 * 60 * 1000;

const OUTCOME_WORDS: Readonly<Record<string, MessageId>> = {
  truncated: "library.import.outcome.truncated",
  rate_limited: "library.import.outcome.rateLimited",
  unauthorized: "library.import.outcome.unauthorized",
  tokens_unreadable: "library.import.outcome.unauthorized",
  provider_error: "library.import.outcome.providerError",
  save_failed: "library.import.outcome.saveFailed",
};

const RETURN_REASONS: Readonly<Record<string, MessageId>> = {
  denied: "library.import.returned.denied",
  expired: "library.import.returned.expired",
  unavailable: "library.import.returned.unavailable",
};

/** Why a file import failed, each a whole message; an unknown reason gets the general one. */
const FILE_FAILURES: Readonly<Record<string, MessageId>> = {
  unrecognised_file: "library.import.file.failed.unrecognised",
  digest_mismatch: "library.import.file.failed.changed",
  upload_not_received: "library.import.file.failed.notReceived",
};

function useRelativeTime() {
  const intl = useIntl();
  return (iso: string) => intl.formatDate(iso, { dateStyle: "medium", timeStyle: "short" });
}

/** Zotero or Mendeley: connect, sync, disconnect, and what the last sync did. */
function ConnectedVendorCard({ view, vendor }: { view: VendorView; vendor: ConnectedVendor }) {
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const time = useRelativeTime();
  /** The vendor named inside a sentence: isolated, so it keeps its own direction. */
  const name = isolate(VENDOR_NAMES[view.vendor] ?? view.vendor);
  const [busy, setBusy] = useState<"connect" | "sync" | "disconnect" | null>(null);
  /** The sync this page asked for: what the connection's last sync was when it was asked. */
  const [asked, setAsked] = useState<{ before: string | null } | null>(null);
  /** The sync that has been watched for its ten minutes without ending. */
  const [watchedOut, setWatchedOut] = useState<object | null>(null);
  const connection = view.connection;
  const lastSync = connection?.last_sync_at ?? null;
  // The sync asked for here has ended once the connection's last sync changes.
  const syncing = asked !== null && lastSync === asked.before ? asked : null;
  const stillSyncing = syncing !== null && watchedOut === syncing;

  // Watched for ten minutes; after that the page says it is still going rather than look forever.
  useEffect(() => {
    if (syncing === null) return undefined;
    const timer = setTimeout(() => setWatchedOut(syncing), SYNC_WATCH_MS);
    return () => clearTimeout(timer);
  }, [syncing]);
  useManagers(syncing !== null && !stillSyncing);

  const failed = (error: unknown, retry: () => void) =>
    toast(
      failureToast(error, intl, intl.formatMessage({ id: "library.import.actionFailed" }), retry),
    );

  const connect = () => {
    setBusy("connect");
    connectManager(client, vendor).then(
      // The tab leaves for the provider, which sends the student back to this page.
      ({ authorize_url }) => window.location.assign(authorize_url),
      (error: unknown) => {
        setBusy(null);
        failed(error, connect);
      },
    );
  };

  const sync = () => {
    setBusy("sync");
    syncManager(client, vendor).then(
      ({ status }) => {
        setBusy(null);
        void queryClient.invalidateQueries({ queryKey: MANAGERS_KEY });
        if (status === "queued") {
          setAsked({ before: lastSync });
          return;
        }
        // Needs reconnecting: the card says so once the connections are read again. Anything else
        // (the queue cannot take it now) is said here, with a way to try again.
        if (status === "reauthorization_required") return;
        toast({
          id: `library-sync-${vendor}`,
          status: "failure",
          title: intl.formatMessage({ id: "library.import.actionFailed" }),
          description: intl.formatMessage({ id: "library.import.syncUnavailable" }),
          action: { label: intl.formatMessage({ id: "library.tryAgain" }), onAction: sync },
        });
      },
      (error: unknown) => {
        setBusy(null);
        failed(error, sync);
      },
    );
  };

  const disconnect = () => {
    setBusy("disconnect");
    disconnectManager(client, vendor).then(
      () => {
        setBusy(null);
        cue("close", { emphasis: "subtle" });
        toast({
          status: "success",
          title: intl.formatMessage({ id: "library.import.disconnected" }, { vendor: name }),
        });
        void queryClient.invalidateQueries({ queryKey: MANAGERS_KEY });
      },
      (error: unknown) => {
        setBusy(null);
        failed(error, disconnect);
      },
    );
  };

  let state: ReactNode;
  let actions: ReactNode;
  if (!view.available) {
    state = (
      <p className="eulen-library-muted">
        {intl.formatMessage({ id: "library.import.unavailable" })}
      </p>
    );
  } else if (connection === null) {
    state = (
      <p className="eulen-library-muted">
        {intl.formatMessage({ id: "library.import.notConnected" })}
      </p>
    );
    actions = (
      <Button variant="outline" loading={busy === "connect"} onClick={connect}>
        {intl.formatMessage({ id: "library.import.connect" })}
      </Button>
    );
  } else if (connection.status === "reauthorization_required") {
    state = (
      <p className="eulen-library-warning">
        {intl.formatMessage({ id: "library.import.reauthorize" }, { vendor: name })}
      </p>
    );
    actions = (
      <>
        <Button variant="outline" loading={busy === "connect"} onClick={connect}>
          {intl.formatMessage({ id: "library.import.reconnect" })}
        </Button>
        <Button variant="ghost" loading={busy === "disconnect"} onClick={disconnect}>
          {intl.formatMessage({ id: "library.import.disconnect" })}
        </Button>
      </>
    );
  } else {
    const outcome =
      connection.last_sync_outcome === null
        ? undefined
        : OUTCOME_WORDS[connection.last_sync_outcome];
    state = (
      <div className="eulen-library-status-lines">
        <p>
          {[
            intl.formatMessage({ id: "library.import.connected" }),
            lastSync === null
              ? intl.formatMessage({ id: "library.import.neverSynced" })
              : intl.formatMessage({ id: "library.import.lastSynced" }, { time: time(lastSync) }),
          ].join(" · ")}
        </p>
        {connection.last_sync_imported === null ? null : (
          <p className="eulen-library-muted">
            {intl.formatMessage(
              { id: "library.import.counts" },
              {
                added: connection.last_sync_imported,
                skipped: connection.last_sync_skipped ?? 0,
              },
            )}
          </p>
        )}
        {outcome === undefined ? null : (
          <p className="eulen-library-warning">
            {intl.formatMessage({ id: outcome }, { vendor: name })}
          </p>
        )}
        {syncing === null ? null : (
          <output className="eulen-library-reading">
            {stillSyncing ? null : <Spinner />}
            {intl.formatMessage({
              id: stillSyncing ? "library.import.stillSyncing" : "library.import.syncing",
            })}
          </output>
        )}
      </div>
    );
    actions = (
      <>
        <Button
          variant="outline"
          loading={busy === "sync"}
          disabled={syncing !== null && !stillSyncing}
          onClick={sync}
        >
          {intl.formatMessage({ id: "library.import.sync" })}
        </Button>
        <Button variant="ghost" loading={busy === "disconnect"} onClick={disconnect}>
          {intl.formatMessage({ id: "library.import.disconnect" })}
        </Button>
      </>
    );
  }

  return (
    <Card variant="outline">
      <CardHeader>
        <CardTitle>
          <span dir="ltr">{VENDOR_NAMES[view.vendor] ?? view.vendor}</span>
        </CardTitle>
        <CardDescription>
          {intl.formatMessage({
            id: vendor === "zotero" ? "library.import.zotero.body" : "library.import.mendeley.body",
          })}
        </CardDescription>
      </CardHeader>
      <CardContent>{state}</CardContent>
      {actions === undefined ? null : <CardFooter>{actions}</CardFooter>}
    </Card>
  );
}

/** What a file import came to, in words. */
function fileImportWords(record: FileImport, intl: ReturnType<typeof useIntl>): string {
  const name = isolate(record.filename);
  if (record.status === "imported") {
    return intl.formatMessage(
      { id: "library.import.file.done" },
      { name, added: record.imported ?? 0, skipped: record.skipped ?? 0 },
    );
  }
  if (record.status === "failed") {
    const id =
      (record.reason === null ? undefined : FILE_FAILURES[record.reason]) ??
      "library.import.file.failed.generic";
    return intl.formatMessage({ id }, { name });
  }
  return intl.formatMessage({ id: "library.import.file.pending" }, { name });
}

/** EndNote, BibTeX or RIS: a file sent to storage, then read by the backend; its outcome when it ends. */
function FileImportCard({ view }: { view: VendorView }) {
  const intl = useIntl();
  const client = useApiClient();
  const queryClient = useQueryClient();
  const limits = useLibraryCapabilities().data?.endnote;
  const picker = useRef<HTMLInputElement>(null);
  const controller = useRef<AbortController | null>(null);
  const [sending, setSending] = useState<string | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const [record, setRecord] = useState<FileImport | null>(null);
  const shown = record ?? view.last_import;
  const pending = shown?.status === "pending";

  useEffect(() => () => controller.current?.abort(), []);

  // An import on its way is looked at every 5 s until it ends; then the Library shows what it added.
  useEffect(() => {
    if (shown === null || shown.status !== "pending") return undefined;
    const timer = setInterval(() => {
      fetchFileImport(client, shown.id).then(
        (next) => {
          setRecord(next);
          if (next.status !== "pending") {
            cue(next.status === "imported" ? "success" : "error", { emphasis: "subtle" });
            refreshLibrary(queryClient);
            void queryClient.invalidateQueries({ queryKey: MANAGERS_KEY });
          }
        },
        () => {
          // A look that fails is tried again on the next tick; the record stands on the server.
        },
      );
    }, 5_000);
    return () => clearInterval(timer);
  }, [shown, client, queryClient]);

  const send = async (file: File) => {
    setRefused(null);
    if (limits === undefined) return;
    const dot = file.name.lastIndexOf(".");
    const extension = dot < 0 ? "" : file.name.slice(dot).toLowerCase();
    if (!limits.extensions.includes(extension)) {
      setRefused(intl.formatMessage({ id: "library.import.file.notAccepted" }));
      return;
    }
    if (file.size > limits.max_bytes) {
      setRefused(
        intl.formatMessage(
          { id: "library.import.file.tooLarge" },
          { size: formatFileSize(limits.max_bytes, intl) },
        ),
      );
      return;
    }
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    setSending(file.name);
    try {
      const sha256 = await hashFile(file, abort.signal);
      const opened = await openFileImport(
        client,
        { filename: file.name, bytes: file.size, sha256 },
        abort.signal,
      );
      await client.putToStorage({
        url: opened.url,
        headers: { "Content-Type": opened.content_type },
        body: file,
        signal: abort.signal,
      });
      setRecord(await fetchFileImport(client, opened.import_id, abort.signal));
    } catch (error) {
      if (isAbortError(error) || abort.signal.aborted) return;
      toast(
        failureToast(
          error,
          intl,
          intl.formatMessage({ id: "library.import.actionFailed" }),
          () => void send(file),
        ),
      );
    } finally {
      if (controller.current === abort) setSending(null);
    }
  };

  return (
    <Card variant="outline">
      <CardHeader>
        <CardTitle>{intl.formatMessage({ id: "library.import.file.title" })}</CardTitle>
        <CardDescription>{intl.formatMessage({ id: "library.import.file.body" })}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="eulen-library-status-lines">
          {limits === undefined ? null : (
            <p className="eulen-library-muted" dir="auto">
              {intl.formatMessage(
                { id: "library.import.file.limit" },
                {
                  extensions: intl.formatList(limits.extensions, { type: "disjunction" }),
                  size: formatFileSize(limits.max_bytes, intl),
                },
              )}
            </p>
          )}
          {refused === null ? null : (
            <p className="eulen-library-warning" role="alert">
              {refused}
            </p>
          )}
          {sending !== null ? (
            <output className="eulen-library-reading">
              <Spinner />
              {intl.formatMessage(
                { id: "library.import.file.uploading" },
                { name: isolate(sending) },
              )}
            </output>
          ) : shown === null ? null : (
            <output className={pending ? "eulen-library-reading" : undefined} dir="auto">
              {pending ? <Spinner /> : null}
              {fileImportWords(shown, intl)}
            </output>
          )}
        </div>
      </CardContent>
      <CardFooter>
        <Button
          variant="outline"
          leadingIcon={<FileUp strokeWidth={2} />}
          disabled={!view.available || limits === undefined || sending !== null || pending}
          onClick={() => picker.current?.click()}
        >
          {intl.formatMessage({ id: "library.import.file.choose" })}
        </Button>
        <input
          ref={picker}
          type="file"
          hidden
          accept={limits?.extensions.join(",")}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file !== undefined) void send(file);
          }}
        />
      </CardFooter>
    </Card>
  );
}

function ImportPage() {
  const intl = useIntl();
  const navigate = useNavigate();
  const renderLink = useRouterAnchor();
  const search: ImportSearch = useSearch({ from: "/_app/library/import" });
  const client = useApiClient();
  const queryClient = useQueryClient();
  const managers = useManagers(false);
  // The provider's answer, read once from the address and kept for this visit.
  const [returned] = useState(search);
  /**
   * How claiming the provider's grant for this account ended (A §7.3): the provider's return names a
   * single-use handle that only the account which began the connection can claim.
   */
  const [claim, setClaim] = useState<"claiming" | "connected" | "failed" | null>(
    returned.result === "authorized" && returned.completion !== undefined ? "claiming" : null,
  );
  const [failedReason, setFailedReason] = useState<string | undefined>(returned.reason);
  const claimed = useRef(false);

  useEffect(() => {
    if (search.result === undefined) return;
    // The address goes back to the page's own at once, so a reload never claims or says it twice.
    void navigate({ to: "/library/import", search: {}, replace: true });
    if (search.result === "failed") cue("error");
  }, [search.result, navigate]);

  useEffect(() => {
    const { vendor, completion } = returned;
    if (claimed.current || returned.result !== "authorized") return;
    if (vendor === undefined || completion === undefined) return;
    claimed.current = true;
    completeManager(client, vendor, completion).then(
      () => {
        cue("success");
        setClaim("connected");
        void queryClient.invalidateQueries({ queryKey: MANAGERS_KEY });
        refreshLibrary(queryClient);
      },
      (error: unknown) => {
        cue("error");
        // A handle used, expired or not this account's is `not_found`: the request expired.
        setFailedReason(
          error instanceof ApiError && error.code === "not_found" ? "expired" : "unavailable",
        );
        setClaim("failed");
      },
    );
  }, [returned, client, queryClient]);

  let banner: ReactNode = null;
  if (returned.vendor !== undefined && returned.result !== undefined) {
    const vendor = isolate(VENDOR_NAMES[returned.vendor] ?? returned.vendor);
    if (claim === "claiming") {
      banner = (
        <output className="eulen-library-reading">
          <Spinner />
          {intl.formatMessage({ id: "library.import.returned.connecting" }, { vendor })}
        </output>
      );
    } else if (claim === "connected") {
      banner = (
        <Banner tone="info">
          {intl.formatMessage({ id: "library.import.returned.connected" }, { vendor })}
        </Banner>
      );
    } else {
      banner = (
        <Banner tone="warning">
          {intl.formatMessage(
            {
              id:
                (failedReason === undefined ? undefined : RETURN_REASONS[failedReason]) ??
                "library.import.returned.unavailable",
            },
            { vendor },
          )}
        </Banner>
      );
    }
  }

  const failure = readFailure(managers);
  let body: ReactNode;
  if (failure !== null) {
    body = (
      <StateMessage
        tone="failure"
        title={intl.formatMessage({ id: "library.import.failed" })}
        reference={failure instanceof ApiError ? failure.correlationId : null}
        headingLevel={2}
        action={
          <Button variant="outline" onClick={() => void managers.refetch()}>
            {intl.formatMessage({ id: "library.tryAgain" })}
          </Button>
        }
      />
    );
  } else if (managers.data === undefined) {
    body = <Placeholder variant="block" ratio={0.4} />;
  } else {
    body = managers.data.map((view) =>
      view.vendor === "endnote" ? (
        <FileImportCard key={view.vendor} view={view} />
      ) : view.vendor === "zotero" || view.vendor === "mendeley" ? (
        <ConnectedVendorCard key={view.vendor} view={view} vendor={view.vendor} />
      ) : null,
    );
  }

  return (
    <div className="eulen-settings-page eulen-library-page">
      <div className="eulen-library-column">
        <ButtonLink
          href="/library"
          render={renderLink}
          variant="ghost"
          size="sm"
          leadingIcon={<ArrowLeft strokeWidth={2} className="eulen-icon-directional" />}
          className="eulen-library-back"
        >
          {intl.formatMessage({ id: "library.import.back" })}
        </ButtonLink>
        <h2 className="eulen-library-item-title">
          {intl.formatMessage({ id: "library.import.title" })}
        </h2>
        <p className="eulen-library-muted">{intl.formatMessage({ id: "library.import.lead" })}</p>
        {banner}
        <div className="eulen-library-cards">
          <ReferenceLookup />
          {body}
        </div>
      </div>
    </div>
  );
}

/** Importing references (26-library.md §4.4, §5; A §7.3): two reference managers and a file. */
export function LibraryImportScreen() {
  return (
    <LibraryI18n>
      <ImportPage />
    </LibraryI18n>
  );
}
