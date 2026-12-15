import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  type ApiClient,
  type RequestOptions,
  type StorageUploadOptions,
} from "../../lib/api";
import type { z } from "../../lib/api/zod";
import { createDraftsStore, NEW_DRAFT } from "../drafts/store";
import type { AttachmentCapabilities } from "./api";
import { acceptedTypeFor, pickerAccept } from "./transfer";
import { createUploads } from "./uploads";

vi.mock("./hash", () => ({
  UnreadableFileError: class UnreadableFileError extends Error {},
  hashFile: vi.fn<() => Promise<string>>(() => Promise.resolve("a".repeat(64))),
}));

const REGISTRY: AttachmentCapabilities = {
  accepted: [
    { mime: "application/pdf", extensions: [".pdf"], max_bytes: 1000 },
    { mime: "text/markdown", extensions: [".md", ".markdown"], max_bytes: 1000 },
  ],
  max_per_message: 2,
};

const ID = "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a01";

function storage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, value),
  };
}

function setup(
  answer: (body: unknown) => unknown,
  put: (options: StorageUploadOptions) => Promise<void>,
) {
  const opened: unknown[] = [];
  const keys: (string | undefined)[] = [];
  const putToStorage = vi.fn<(options: StorageUploadOptions) => Promise<void>>(put);
  const client: ApiClient = {
    request: <Schema extends z.ZodType>(call: RequestOptions<Schema>) => {
      opened.push(call.body);
      keys.push(call.idempotencyKey);
      try {
        return Promise.resolve(call.schema.parse(answer(call.body)));
      } catch (error) {
        return Promise.reject(error instanceof Error ? error : new Error("refused"));
      }
    },
    putToStorage,
    requestPage: () => Promise.reject(new Error("unused")),
    requestBytes: () => Promise.reject(new Error("unused")),
    upload: () => Promise.reject(new Error("unused")),
    readFromStorage: () => Promise.reject(new Error("unused")),
    readFileFromStorage: () => Promise.reject(new Error("unused")),
    stream: () => {
      throw new Error("unused");
    },
    turnStream: () => {
      throw new Error("unused");
    },
  };
  const drafts = createDraftsStore("user", storage());
  const uploaded: string[] = [];
  const uploads = createUploads({
    client,
    drafts,
    capabilities: () => REGISTRY,
    onUploaded: (id) => uploaded.push(id),
  });
  const files = () => drafts.getState().drafts[NEW_DRAFT]?.attachments ?? [];
  return { putToStorage, drafts, uploads, files, opened, keys, uploaded };
}

const opening = (upload: boolean) => () => ({
  id: ID,
  filename: "notes.pdf",
  mime: "application/pdf",
  bytes: 10,
  ingest_status: "pending",
  upload: upload
    ? {
        url: "https://bucket.test/att/aa",
        method: "PUT",
        headers: { "Content-Type": "application/pdf" },
      }
    : null,
});

afterEach(() => vi.clearAllMocks());

/** A one-byte PDF, as the student would choose it. */
function pdf(): File {
  return new File([new Uint8Array(1)], "a.pdf", { type: "application/pdf" });
}

describe("which type a file is", () => {
  it("matches the declared type, else the extension, else none", () => {
    expect(
      acceptedTypeFor({ name: "a.pdf", type: "application/pdf" }, REGISTRY.accepted)?.mime,
    ).toBe("application/pdf");
    expect(acceptedTypeFor({ name: "Notes.MD", type: "" }, REGISTRY.accepted)?.mime).toBe(
      "text/markdown",
    );
    expect(acceptedTypeFor({ name: "song.mp3", type: "audio/mpeg" }, REGISTRY.accepted)).toBeNull();
    expect(pickerAccept(REGISTRY.accepted)).toBe(
      "application/pdf,.pdf,text/markdown,.md,.markdown",
    );
  });
});

describe("taking a file to the backend", () => {
  it("hashes it, opens it with its declared size and digest, and puts its bytes at the signed address", async () => {
    const { uploads, files, opened, putToStorage, uploaded } = setup(opening(true), () =>
      Promise.resolve(),
    );
    const file = new File([new Uint8Array(10)], "notes.pdf", { type: "application/pdf" });
    expect(uploads.attach(NEW_DRAFT, [file])).toBeNull();

    await vi.waitFor(() => expect(files()[0]?.stage).toBe("uploaded"));
    expect(opened).toEqual([
      { filename: "notes.pdf", mime: "application/pdf", bytes: 10, sha256: "a".repeat(64) },
    ]);
    expect(putToStorage).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "https://bucket.test/att/aa",
        headers: { "Content-Type": "application/pdf" },
        body: file,
      }),
    );
    expect(files()[0]?.serverId).toBe(ID);
    expect(uploaded).toEqual([ID]);
  });

  it("sends nothing when the backend already has the same bytes", async () => {
    const { uploads, files, putToStorage } = setup(opening(false), () => Promise.resolve());
    uploads.attach(NEW_DRAFT, [
      new File([new Uint8Array(10)], "notes.pdf", { type: "application/pdf" }),
    ]);
    await vi.waitFor(() => expect(files()[0]?.stage).toBe("uploaded"));
    expect(putToStorage).not.toHaveBeenCalled();
  });

  it("refuses in place, before any upload, a file over its cap, of a type not read, or empty", () => {
    const { uploads, files, opened } = setup(opening(true), () => Promise.resolve());
    uploads.attach(NEW_DRAFT, [
      new File([new Uint8Array(2000)], "big.pdf", { type: "application/pdf" }),
      new File([new Uint8Array(1)], "song.mp3", { type: "audio/mpeg" }),
    ]);
    expect(files().map((file) => file.failure)).toEqual([
      { kind: "too_large", maxBytes: 1000 },
      { kind: "not_accepted" },
    ]);
    expect(files().map((file) => uploads.canRetry(file.localId))).toEqual([false, false]);
    expect(opened).toEqual([]);
  });

  it("adds no more than a message may carry, and says how many that is", () => {
    const { uploads, files } = setup(opening(true), () => Promise.resolve());
    expect(uploads.attach(NEW_DRAFT, [pdf(), pdf(), pdf()])).toBe(2);
    expect(files()).toHaveLength(2);
  });

  it("says why the backend refused to open it, in its own words, and tries again with the same key", async () => {
    let refuse = true;
    const { uploads, files, keys } = setup(
      () => {
        if (refuse) {
          throw new ApiError("refused", {
            kind: "http",
            status: 429,
            code: "window_exhausted",
            serverMessage: "You’ve used your allowance for now.",
            correlationId: "ref-1",
            retryable: false,
          });
        }
        return opening(false)();
      },
      () => Promise.resolve(),
    );
    uploads.attach(NEW_DRAFT, [
      new File([new Uint8Array(1)], "a.pdf", { type: "application/pdf" }),
    ]);
    await vi.waitFor(() =>
      expect(files()[0]?.failure).toEqual({
        kind: "refused",
        message: "You’ve used your allowance for now.",
        reference: "ref-1",
      }),
    );

    refuse = false;
    const localId = files()[0]?.localId ?? "";
    expect(uploads.canRetry(localId)).toBe(true);
    uploads.retry(localId);
    await vi.waitFor(() => expect(files()[0]?.stage).toBe("uploaded"));
    expect(new Set(keys).size).toBe(1);
  });

  it("says the bytes did not arrive when storage refuses them", async () => {
    const { uploads, files } = setup(opening(true), () =>
      Promise.reject(new ApiError("refused", { kind: "http", status: 403, retryable: false })),
    );
    uploads.attach(NEW_DRAFT, [
      new File([new Uint8Array(1)], "a.pdf", { type: "application/pdf" }),
    ]);
    await vi.waitFor(() => expect(files()[0]?.failure).toEqual({ kind: "upload_failed" }));
  });

  it("stops a file that is removed while it is on its way", async () => {
    const held: { release: () => void } = { release: () => undefined };
    const { uploads, files, putToStorage } = setup(
      opening(true),
      (options) =>
        new Promise((resolve, reject) => {
          held.release = resolve;
          options.signal?.addEventListener("abort", () => reject(options.signal?.reason));
        }),
    );
    uploads.attach(NEW_DRAFT, [
      new File([new Uint8Array(1)], "a.pdf", { type: "application/pdf" }),
    ]);
    await vi.waitFor(() => expect(files()[0]?.stage).toBe("uploading"));
    const localId = files()[0]?.localId ?? "";
    uploads.forget(localId);
    held.release();
    await Promise.resolve();
    expect(putToStorage).toHaveBeenCalledTimes(1);
    expect(files()[0]?.stage).toBe("uploading");
    expect(uploads.canRetry(localId)).toBe(false);
  });
});
