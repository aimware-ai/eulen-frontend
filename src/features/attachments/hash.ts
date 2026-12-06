import { trustedWorkerUrl } from "../../lib/security/trusted-types";
/** What the worker (`hash.worker.ts`) answers. */
type HashAnswer = { digest: string } | { error: "unreadable" };

/** The file could not be read to hash it: it was moved, deleted or made unreadable after it was chosen. */
export class UnreadableFileError extends Error {
  constructor() {
    super("The file could not be read");
    this.name = "UnreadableFileError";
  }
}

/**
 * The file's SHA-256 as lowercase hex, computed in a worker of its own so the page keeps answering
 * while a large file is read (19-workspace-architecture.md §9.2). The worker ends when the digest is
 * known, when it fails, or when `signal` aborts (the file was removed meanwhile).
 */
export function hashFile(file: Blob, signal?: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason);
      return;
    }
    const worker = new Worker(trustedWorkerUrl("hash"), { type: "module" });
    const end = () => {
      worker.terminate();
      signal?.removeEventListener("abort", onAbort);
    };
    function onAbort() {
      end();
      reject(signal?.reason);
    }
    worker.addEventListener("message", (event: MessageEvent<HashAnswer>) => {
      end();
      if ("digest" in event.data) resolve(event.data.digest);
      else reject(new UnreadableFileError());
    });
    worker.addEventListener("error", () => {
      end();
      reject(new UnreadableFileError());
    });
    signal?.addEventListener("abort", onAbort, { once: true });
    // A dedicated worker of this page: `postMessage` here takes no target origin.
    // oxlint-disable-next-line unicorn/require-post-message-target-origin
    worker.postMessage(file);
  });
}
