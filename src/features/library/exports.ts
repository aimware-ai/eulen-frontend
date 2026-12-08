import { useIntl } from "react-intl";
import { toast } from "../../components/toast/toast";
import { type ApiClient, isAbortError, useApiClient } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { z } from "../../lib/api/zod";
import { cue } from "../../lib/sound/sound";
import { pollDelay } from "../attachments/queries";
import { failureToast } from "../chat/failures";
import type { ReferenceFormat } from "./api";

/**
 * Exporting citations from the Library (25-library-architecture.md §7.5): one item's
 * (`subject_kind: "library_item"`) or a bibliography of several (`"library_items"`), asked for with
 * `POST /v1/exports`, rendered by the backend's worker, looked at until it settles (1 s → 5 s), then
 * downloaded from its link, which names the file. A file on its way keeps going while the student uses
 * the rest of Eulen; it stops on sign-out.
 */

const exportSchema = z.object({
  id: z.uuid(),
  status: z.string(),
  error_reason: z.string().nullable().default(null),
  url: z.string().nullable().default(null),
});
type Export = z.output<typeof exportSchema>;

export type CitationSubject = { kind: "item"; id: string } | { kind: "items"; ids: string[] };

const settled = (status: string) => status !== "pending" && status !== "processing";

function createExport(client: ApiClient, subject: CitationSubject, format: ReferenceFormat) {
  return client.request({
    method: "POST",
    path: "/v1/exports",
    body:
      subject.kind === "item"
        ? { subject_kind: "library_item", subject_id: subject.id, format }
        : { subject_kind: "library_items", subject_ids: subject.ids, format },
    schema: exportSchema,
  });
}

function fetchExport(client: ApiClient, id: string, signal: AbortSignal) {
  return client.request({
    method: "GET",
    path: `/v1/exports/${encodeURIComponent(id)}`,
    schema: exportSchema,
    signal,
  });
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(signal.reason);
      },
      { once: true },
    );
  });
}

/** Hands a ready file to the browser: the link's own `Content-Disposition` names and saves it. */
function download(url: string) {
  const link = document.createElement("a");
  link.href = url;
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
}

/** Asks for a citation file, follows it to its end, and downloads it, saying each step in one toast. */
export function useCitationExport(): (subject: CitationSubject, format: ReferenceFormat) => void {
  const intl = useIntl();
  const client = useApiClient();
  const auth = useAuth();

  function start(subject: CitationSubject, format: ReferenceFormat) {
    const id = `library-export-${subject.kind === "item" ? subject.id : subject.ids.join(",")}-${format}`;
    const controller = new AbortController();
    const stop = auth.onSignOut(() => controller.abort());
    toast({ id, status: "pending", title: intl.formatMessage({ id: "library.export.making" }) });

    const failed = (error: unknown) =>
      toast(
        failureToast(
          error,
          intl,
          intl.formatMessage({ id: "library.export.failed" }),
          () => start(subject, format),
          id,
        ),
      );

    const follow = async (): Promise<Export> => {
      let current = await createExport(client, subject, format);
      for (let looks = 1; !settled(current.status); looks += 1) {
        await wait(pollDelay(looks), controller.signal);
        current = await fetchExport(client, current.id, controller.signal);
      }
      return current;
    };

    follow()
      .then((done) => {
        if (done.status === "ready" && done.url !== null) {
          download(done.url);
          cue("success", { emphasis: "subtle" });
          toast.update(id, {
            status: "success",
            title: intl.formatMessage({ id: "library.export.done" }),
            sound: "silent",
          });
          return;
        }
        toast.update(id, {
          status: "failure",
          title: intl.formatMessage({ id: "library.export.failed" }),
          description: intl.formatMessage({
            id: done.status === "expired" ? "library.export.expired" : "library.export.notMade",
          }),
          action: {
            label: intl.formatMessage({ id: "library.tryAgain" }),
            onAction: () => start(subject, format),
          },
        });
      })
      .catch((error: unknown) => {
        // Signed out: the file is not this account's to have any more, and nor is its toast.
        if (isAbortError(error) || controller.signal.aborted) {
          toast.dismiss(id);
          return;
        }
        failed(error);
      })
      .finally(stop);
  }

  return start;
}
