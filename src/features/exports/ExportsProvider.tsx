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
import type { MessageId } from "../../lib/i18n/messages";
import {
  createExport,
  type Export,
  type ExportSubject,
  fetchExport,
  isSettled,
  regenerateExport,
  type ReportFormat,
} from "./api";

/** A subject's export on its way: which file, and the backend's id once it has one. */
interface Pending {
  subject: ExportSubject;
  format: ReportFormat;
  exportId: string | null;
  /**
   * Which attempt this is: a file made again keeps its id, and its follower must not read the last
   * attempt's settled answer from the cache as this one's.
   */
  attempt: string;
}

interface ExportsContextValue {
  /** The subjects being exported, by `subjectKey`. */
  pending: ReadonlyMap<string, Pending>;
  start: (subject: ExportSubject, format: ReportFormat) => void;
}

const ExportsContext = createContext<ExportsContextValue | null>(null);

/** A subject's key in `pending`: a message and a Council session never share one. */
export function subjectKey(subject: ExportSubject): string {
  return subject.kind === "message" ? subject.id : `${subject.kind}:${subject.id}`;
}

/** What a finished or failed export of each kind is called in its toast. */
const WORDS: Record<ExportSubject["kind"], { done: MessageId; failed: MessageId }> = {
  message: { done: "chat.export.done", failed: "chat.export.failed" },
  council_session: { done: "council.export.done", failed: "council.export.failed" },
};

/** One toast per subject: its failure, then the next attempt's outcome, in place. */
const toastId = (key: string) => `export-${key}`;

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
 * list or the student opens another thread (or a Council answer's, 30-council-and-tasks.md K8). One file
 * per subject at a time, however it is asked for (the
 * menu, or a toast's Try again). A ready file downloads; a failure says so in a toast with Try again
 * (D9), and that toast follows the next attempt in place to its outcome.
 */
export function ExportsProvider({ children }: { children: ReactNode }) {
  const intl = useIntl();
  const client = useApiClient();
  const [pending, setPending] = useState<ReadonlyMap<string, Pending>>(new Map());
  /** The subjects with a file on its way, read and written in handlers only: the one guard. */
  const onTheirWay = useRef(new Set<string>());

  function put(key: string, entry: Pending | null) {
    if (entry === null) onTheirWay.current.delete(key);
    else onTheirWay.current.add(key);
    setPending((all) => {
      const next = new Map(all);
      if (entry === null) next.delete(key);
      else next.set(key, entry);
      return next;
    });
  }

  /** Claims the subject for one attempt; null when a file of it is already on its way. */
  function claim(
    subject: ExportSubject,
    format: ReportFormat,
    exportId: string | null,
  ): string | null {
    const key = subjectKey(subject);
    if (onTheirWay.current.has(key)) return null;
    const attempt = crypto.randomUUID();
    put(key, { subject, format, exportId, attempt });
    return attempt;
  }

  /** A failure toast's Try again: the toast says the file is being made, then how that ended. */
  function retrying(subject: ExportSubject) {
    toast.update(toastId(subjectKey(subject)), {
      status: "pending",
      title: intl.formatMessage({ id: "message.exporting" }),
    });
  }

  function failed(subject: ExportSubject, error: unknown, retry: () => void) {
    const key = subjectKey(subject);
    put(key, null);
    toast(
      failureToast(
        error,
        intl,
        intl.formatMessage({ id: WORDS[subject.kind].failed }),
        retry,
        toastId(key),
      ),
    );
  }

  function start(subject: ExportSubject, format: ReportFormat) {
    const attempt = claim(subject, format, null);
    if (attempt === null) return;
    createExport(client, subject, format).then(
      (created) => put(subjectKey(subject), { subject, format, exportId: created.id, attempt }),
      (error: unknown) =>
        failed(subject, error, () => {
          if (onTheirWay.current.has(subjectKey(subject))) return;
          retrying(subject);
          start(subject, format);
        }),
    );
  }

  /** Follows the same export again, after the looks at it failed: it may have finished meanwhile. */
  function follow(subject: ExportSubject, format: ReportFormat, exportId: string) {
    if (claim(subject, format, exportId) !== null) retrying(subject);
  }

  /** A failed or expired export, made again under the same id, then followed afresh. */
  function remake(subject: ExportSubject, format: ReportFormat, exportId: string) {
    const attempt = claim(subject, format, null);
    if (attempt === null) return;
    retrying(subject);
    regenerateExport(client, exportId).then(
      () => put(subjectKey(subject), { subject, format, exportId, attempt }),
      (error: unknown) => failed(subject, error, () => remake(subject, format, exportId)),
    );
  }

  function settled(subject: ExportSubject, format: ReportFormat, done: Export) {
    const key = subjectKey(subject);
    put(key, null);
    if (done.status === "ready" && done.url !== null) {
      download(done.url);
      cue("success", { emphasis: "subtle" });
      // A failure toast from an earlier attempt, if one is open, now says it worked.
      toast.update(toastId(key), {
        status: "success",
        title: intl.formatMessage({ id: WORDS[subject.kind].done }),
        sound: "silent",
      });
      return;
    }
    toast({
      id: toastId(key),
      status: "failure",
      title: intl.formatMessage({ id: WORDS[subject.kind].failed }),
      description: intl.formatMessage({
        id: done.status === "expired" ? "chat.export.expired" : "chat.export.notMade",
      }),
      action: {
        label: intl.formatMessage({ id: "chat.tryAgain" }),
        onAction: () => remake(subject, format, done.id),
      },
    });
  }

  return (
    <ExportsContext value={{ pending, start }}>
      {children}
      {[...pending].flatMap(([key, { subject, format, exportId, attempt }]) =>
        exportId === null
          ? []
          : [
              <Follower
                key={`${key}:${exportId}:${attempt}`}
                exportId={exportId}
                attempt={attempt}
                onSettled={(done) => settled(subject, format, done)}
                onUnreachable={(error) =>
                  failed(subject, error, () => follow(subject, format, exportId))
                }
              />,
            ],
      )}
    </ExportsContext>
  );
}

/** The workspace's exports: which subjects have a file on its way, and asking for one. */
export function useExportsInWorkspace(): ExportsContextValue {
  const context = use(ExportsContext);
  if (context === null) throw new Error("useExportsInWorkspace needs an ExportsProvider");
  return context;
}
