import { useQuery } from "@tanstack/react-query";
import {
  createContext,
  type ReactNode,
  use,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { useIntl } from "react-intl";
import { toast } from "../../components/toast/toast";
import { useApiClient } from "../../lib/api";
import { cue } from "../../lib/sound/sound";
import { pollDelay } from "../attachments/queries";
import { failureToast } from "../chat/failures";
import {
  createReportExport,
  type Export,
  fetchExport,
  isSettled,
  regenerateExport,
  type ReportFormat,
} from "./api";

/** A report's export on its way: which file, and the backend's id once it has one. */
interface Pending {
  format: ReportFormat;
  exportId: string | null;
  /**
   * Which attempt this is: a file made again keeps its id, and its follower must not read the last
   * attempt's settled answer from the cache as this one's.
   */
  attempt: string;
}

interface ExportsContextValue {
  /** The reports being exported, by message id. */
  pending: ReadonlyMap<string, Pending>;
  start: (messageId: string, format: ReportFormat) => void;
}

const ExportsContext = createContext<ExportsContextValue | null>(null);

/** One toast per report: its failure, then the next attempt's outcome, in place. */
const toastId = (messageId: string) => `export-${messageId}`;

/** Hands a ready file to the browser: the link's own `Content-Disposition` names and saves it. */
function download(url: string) {
  const link = document.createElement("a");
  link.href = url;
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
}

/**
 * Follows one export until it settles, rendering nothing: polled 1 s, 2 s, 4 s, then every 5 s (as
 * attachments are, doc 19 §9.2), paused while the tab is hidden; nothing pushes an export's end. A look
 * that fails after the client's own retries is reported once, rather than looked at forever.
 */
function Follower({
  exportId,
  attempt,
  onSettled,
  onUnreachable,
}: {
  exportId: string;
  attempt: string;
  onSettled: (settled: Export) => void;
  onUnreachable: (error: unknown) => void;
}) {
  const client = useApiClient();
  const query = useQuery({
    queryKey: ["exports", exportId, attempt],
    queryFn: ({ signal }) => fetchExport(client, exportId, signal),
    refetchInterval: (state) =>
      state.state.data !== undefined && isSettled(state.state.data.status)
        ? false
        : pollDelay(state.state.dataUpdateCount),
    gcTime: 0,
  });
  const reported = useRef(false);
  const settled = useEffectEvent((done: Export) => onSettled(done));
  const unreachable = useEffectEvent((error: unknown) => onUnreachable(error));
  useEffect(() => {
    if (reported.current) return;
    if (query.data !== undefined && isSettled(query.data.status)) {
      reported.current = true;
      settled(query.data);
    } else if (query.isError) {
      reported.current = true;
      unreachable(query.error);
    }
  }, [query.data, query.isError, query.error]);
  return null;
}

/**
 * Exports asked for in the workspace (20-chat.md C16, amended 2026-12-07): kept here rather than in the
 * message that asked, so a file still on its way arrives after the message scrolls out of the virtual
 * list or the student opens another thread. One file per report at a time, however it is asked for (the
 * menu, or a toast's Try again). A ready file downloads; a failure says so in a toast with Try again
 * (D9), and that toast follows the next attempt in place to its outcome.
 */
export function ExportsProvider({ children }: { children: ReactNode }) {
  const intl = useIntl();
  const client = useApiClient();
  const [pending, setPending] = useState<ReadonlyMap<string, Pending>>(new Map());
  /** The reports with a file on its way, read and written in handlers only: the one guard. */
  const onTheirWay = useRef(new Set<string>());

  function put(messageId: string, entry: Pending | null) {
    if (entry === null) onTheirWay.current.delete(messageId);
    else onTheirWay.current.add(messageId);
    setPending((all) => {
      const next = new Map(all);
      if (entry === null) next.delete(messageId);
      else next.set(messageId, entry);
      return next;
    });
  }

  /** Claims the report for one attempt; false when a file of it is already on its way. */
  function claim(messageId: string, format: ReportFormat, exportId: string | null): string | null {
    if (onTheirWay.current.has(messageId)) return null;
    const attempt = crypto.randomUUID();
    put(messageId, { format, exportId, attempt });
    return attempt;
  }

  /** A failure toast's Try again: the toast says the file is being made, then how that ended. */
  function retrying(messageId: string) {
    toast.update(toastId(messageId), {
      status: "pending",
      title: intl.formatMessage({ id: "message.exporting" }),
    });
  }

  function failed(messageId: string, error: unknown, retry: () => void) {
    put(messageId, null);
    toast(
      failureToast(
        error,
        intl,
        intl.formatMessage({ id: "chat.export.failed" }),
        retry,
        toastId(messageId),
      ),
    );
  }

  function start(messageId: string, format: ReportFormat) {
    const attempt = claim(messageId, format, null);
    if (attempt === null) return;
    createReportExport(client, messageId, format).then(
      (created) => put(messageId, { format, exportId: created.id, attempt }),
      (error: unknown) =>
        failed(messageId, error, () => {
          if (onTheirWay.current.has(messageId)) return;
          retrying(messageId);
          start(messageId, format);
        }),
    );
  }

  /** Follows the same export again, after the looks at it failed: it may have finished meanwhile. */
  function follow(messageId: string, format: ReportFormat, exportId: string) {
    if (claim(messageId, format, exportId) !== null) retrying(messageId);
  }

  /** A failed or expired export, made again under the same id, then followed afresh. */
  function remake(messageId: string, format: ReportFormat, exportId: string) {
    const attempt = claim(messageId, format, null);
    if (attempt === null) return;
    retrying(messageId);
    regenerateExport(client, exportId).then(
      () => put(messageId, { format, exportId, attempt }),
      (error: unknown) => failed(messageId, error, () => remake(messageId, format, exportId)),
    );
  }

  function settled(messageId: string, format: ReportFormat, done: Export) {
    put(messageId, null);
    if (done.status === "ready" && done.url !== null) {
      download(done.url);
      cue("success", { emphasis: "subtle" });
      // A failure toast from an earlier attempt, if one is open, now says it worked.
      toast.update(toastId(messageId), {
        status: "success",
        title: intl.formatMessage({ id: "chat.export.done" }),
        sound: "silent",
      });
      return;
    }
    toast({
      id: toastId(messageId),
      status: "failure",
      title: intl.formatMessage({ id: "chat.export.failed" }),
      description: intl.formatMessage({
        id: done.status === "expired" ? "chat.export.expired" : "chat.export.notMade",
      }),
      action: {
        label: intl.formatMessage({ id: "chat.tryAgain" }),
        onAction: () => remake(messageId, format, done.id),
      },
    });
  }

  return (
    <ExportsContext value={{ pending, start }}>
      {children}
      {[...pending].flatMap(([messageId, { format, exportId, attempt }]) =>
        exportId === null
          ? []
          : [
              <Follower
                key={`${messageId}:${exportId}:${attempt}`}
                exportId={exportId}
                attempt={attempt}
                onSettled={(done) => settled(messageId, format, done)}
                onUnreachable={(error) =>
                  failed(messageId, error, () => follow(messageId, format, exportId))
                }
              />,
            ],
      )}
    </ExportsContext>
  );
}

/** The workspace's exports: which reports have a file on its way, and asking for one. */
export function useExportsInWorkspace(): ExportsContextValue {
  const context = use(ExportsContext);
  if (context === null) throw new Error("useExportsInWorkspace needs an ExportsProvider");
  return context;
}
