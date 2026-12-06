/**
 * Computes a file's SHA-256 off the main thread (19-workspace-architecture.md §9.2): the storage key is
 * the file's digest, and a large file's bytes must not hold up typing while they are read and hashed.
 * Takes a `File` (passed by reference, not copied), answers with `{ digest }` (lowercase hex), or with
 * `{ error: "unreadable" }` when the file could not be read (it was moved or deleted after it was
 * chosen). The answer's type is `HashAnswer` in `hash.ts`.
 *
 * It imports and exports nothing, so its names are kept in a block of their own.
 */
{
  interface WorkerScope {
    addEventListener(type: "message", listener: (event: MessageEvent<Blob>) => void): void;
    postMessage(message: { digest: string } | { error: "unreadable" }): void;
  }

  // The app's TypeScript program has the DOM's types, where `self` is a window; in this file it is the
  // worker's own scope, whose two members used here are named above.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  const scope = self as unknown as WorkerScope;

  // A worker answers the page that started it: it has no target origin to name.
  scope.addEventListener("message", (event) => {
    event.data
      .arrayBuffer()
      .then((bytes) => crypto.subtle.digest("SHA-256", bytes))
      .then((digest) =>
        Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join(""),
      )
      // oxlint-disable-next-line unicorn/require-post-message-target-origin
      .then((digest) => scope.postMessage({ digest }))
      // oxlint-disable-next-line unicorn/require-post-message-target-origin
      .catch(() => scope.postMessage({ error: "unreadable" }));
  });
}
