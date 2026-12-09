import type { IntlShape } from "react-intl";
import { toast } from "../../components/toast/toast";
import { type ApiClient, isAbortError, useApiClient } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { cue } from "../../lib/sound/sound";
import { pollDelay } from "../attachments/queries";
import { failureToast } from "../chat/failures";
import { type Export, exportSchema, fetchExport, isSettled } from "./api";

/**
 * A file asked for with `POST /v1/exports` and followed to its end in one toast (25-library-architecture.md
 * §7.5, 28-flashcards-architecture.md §10): rendered by the backend's worker, looked at until it settles
 * (1 s → 5 s), then downloaded from its link, which names the file. It keeps going while the student uses
 * the rest of Eulen, and stops on sign-out. The words are the caller's, from its own catalog.
 */

/** What the toast says at each step, in the caller's words. */
export interface ExportWords {
  making: string;
  done: string;
  failed: string;
  /** The link lapsed before the file was taken. */
  expired: string;
  /** The worker could not render it. */
  notMade: string;
  tryAgain: string;
}

export interface ExportRequest {
  /** One toast per file: a second request for the same file speaks in the same place. */
  toastId: string;
  /** `ExportCreateRequest`: the subject and the format, as the backend names them. */
  body: Record<string, unknown>;
  words: ExportWords;
}

function createExport(client: ApiClient, body: Record<string, unknown>): Promise<Export> {
  return client.request({ method: "POST", path: "/v1/exports", body, schema: exportSchema });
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

/** Asks for a file, follows it to its end, and downloads it, saying each step in one toast. */
export function useFollowedExport(intl: IntlShape): (request: ExportRequest) => void {
  const client = useApiClient();
  const auth = useAuth();

  function start(request: ExportRequest) {
    const { toastId: id, body, words } = request;
    const controller = new AbortController();
    const stop = auth.onSignOut(() => controller.abort());
    toast({ id, status: "pending", title: words.making });

    const follow = async (): Promise<Export> => {
      let current = await createExport(client, body);
      for (let looks = 1; !isSettled(current.status); looks += 1) {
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
          toast.update(id, { status: "success", title: words.done, sound: "silent" });
          return;
        }
        toast.update(id, {
          status: "failure",
          title: words.failed,
          description: done.status === "expired" ? words.expired : words.notMade,
          action: { label: words.tryAgain, onAction: () => start(request) },
        });
      })
      .catch((error: unknown) => {
        // Signed out: the file is not this account's to have any more, and nor is its toast.
        if (isAbortError(error) || controller.signal.aborted) {
          toast.dismiss(id);
          return;
        }
        toast(failureToast(error, intl, words.failed, () => start(request), id));
      })
      .finally(stop);
  }

  return start;
}
