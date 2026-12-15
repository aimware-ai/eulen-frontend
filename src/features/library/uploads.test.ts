import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  type ApiClient,
  type RequestOptions,
  type StorageUploadOptions,
} from "../../lib/api";
import type { z } from "../../lib/api/zod";
import type { AcceptedType } from "../attachments/api";
import { hashFile } from "../attachments/hash";
import { CONCURRENT_UPLOADS, createLibraryUploads } from "./uploads";

vi.mock("../attachments/hash", () => ({
  UnreadableFileError: class UnreadableFileError extends Error {},
  hashFile: vi.fn<() => Promise<string>>(() => Promise.resolve("a".repeat(64))),
}));

const ACCEPTED: AcceptedType[] = [
  { mime: "application/pdf", extensions: [".pdf"], max_bytes: 1000 },
  { mime: "text/plain", extensions: [".txt"], max_bytes: 1000 },
];

let next = 0;
const uuid = () => `0b8f7d1e-4b1a-4c39-9a51-${String(++next).padStart(12, "0")}`;

/** The backend's answer to opening a file: a new item, an existing one, or one to upload. */
function opened(body: { filename: string }, options: { existing?: boolean; upload?: boolean }) {
  return {
    id: uuid(),
    kind: "upload",
    title: body.filename,
    tags: [],
    note: null,
    ingest_status: "pending",
    error_reason: null,
    bookmarked_document_id: null,
    existing: options.existing ?? false,
    upload:
      options.upload === false
        ? null
        : { url: "https://bucket.test/k", method: "PUT", content_type: "application/pdf" },
  };
}

function setup(
  answer: (body: { filename: string }) => unknown,
  put: (options: StorageUploadOptions) => Promise<void> = () => Promise.resolve(),
) {
  const bodies: unknown[] = [];
  const keys: (string | undefined)[] = [];
  const putToStorage = vi.fn<(options: StorageUploadOptions) => Promise<void>>(put);
  const client: ApiClient = {
    request: <Schema extends z.ZodType>(call: RequestOptions<Schema>) => {
      bodies.push(call.body);
      keys.push(call.idempotencyKey);
      try {
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the test's own bodies
        return Promise.resolve(call.schema.parse(answer(call.body as { filename: string })));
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
  const queryClient = new QueryClient();
  const uploads = createLibraryUploads({ client, queryClient });
  const list = () => uploads.store.getState().uploads;
  return { uploads, list, bodies, keys, putToStorage, queryClient };
}

function file(name = "a.pdf", size = 1, type = "application/pdf"): File {
  return new File([new Uint8Array(size)], name, { type });
}

/** Lets every pending promise settle. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => vi.clearAllMocks());

describe("the Library's uploads", () => {
  it("refuses a file before sending anything: not read, empty, or over its cap", async () => {
    const { uploads, list, bodies } = setup((body) => opened(body, {}));
    uploads.add(
      [file("song.mp3", 1, "audio/mpeg"), file("empty.pdf", 0), file("big.pdf", 1001)],
      ACCEPTED,
    );
    await settle();
    expect(list().map((upload) => [upload.stage, upload.failure?.kind])).toEqual([
      ["failed", "not_accepted"],
      ["failed", "empty"],
      ["failed", "too_large"],
    ]);
    expect(bodies).toEqual([]);
    expect(uploads.canRetry(list()[0]?.localId ?? "")).toBe(false);
  });

  it("hashes, opens with the file's facts and a key, puts the bytes as signed, then leaves the list", async () => {
    const { uploads, list, bodies, keys, putToStorage } = setup((body) => opened(body, {}));
    uploads.add([file("notes.pdf", 10)], ACCEPTED);
    await settle();
    expect(bodies).toEqual([
      { filename: "notes.pdf", mime: "application/pdf", bytes: 10, sha256: "a".repeat(64) },
    ]);
    expect(keys[0]).toEqual(expect.any(String));
    expect(putToStorage).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "https://bucket.test/k",
        headers: { "Content-Type": "application/pdf" },
      }),
    );
    expect(list()).toEqual([]);
  });

  it("says a file was in the Library already, sending no bytes", async () => {
    const { uploads, list, putToStorage } = setup((body) =>
      opened(body, { existing: true, upload: false }),
    );
    uploads.add([file()], ACCEPTED);
    await settle();
    expect(putToStorage).not.toHaveBeenCalled();
    expect(list()).toHaveLength(1);
    expect(list()[0]?.stage).toBe("existing");
    expect(list()[0]?.item?.title).toBe("a.pdf");
  });

  it(`takes ${CONCURRENT_UPLOADS} files at a time, the rest waiting their turn`, async () => {
    const releases: (() => void)[] = [];
    const { uploads, list, putToStorage } = setup(
      (body) => opened(body, {}),
      () => new Promise<void>((resolve) => releases.push(resolve)),
    );
    uploads.add([file("1.pdf"), file("2.pdf"), file("3.pdf")], ACCEPTED);
    await settle();
    expect(putToStorage).toHaveBeenCalledTimes(CONCURRENT_UPLOADS);
    expect(list().map((upload) => upload.stage)).toEqual(["uploading", "uploading", "waiting"]);

    releases[0]?.();
    await settle();
    expect(putToStorage).toHaveBeenCalledTimes(3);
    expect(list().map((upload) => upload.name)).toEqual(["2.pdf", "3.pdf"]);
  });

  it("says why the backend refused, and tries again with the same key without hashing again", async () => {
    let refuse = true;
    const { uploads, list, keys } = setup((body) => {
      if (refuse) {
        throw new ApiError("refused", {
          kind: "http",
          status: 413,
          code: "storage_full",
          serverMessage: "Your Library is full.",
          retryable: false,
        });
      }
      return opened(body, {});
    });
    uploads.add([file()], ACCEPTED);
    await settle();
    const [failed] = list();
    expect(failed?.stage).toBe("failed");
    expect(failed?.failure).toEqual({
      kind: "refused",
      message: "Your Library is full.",
      reference: null,
    });

    refuse = false;
    uploads.retry(failed?.localId ?? "");
    await settle();
    expect(list()).toEqual([]);
    expect(keys[1]).toBe(keys[0]);
    expect(hashFile).toHaveBeenCalledTimes(1);
  });

  it("a lost connection is said as one", async () => {
    const { uploads, list } = setup(() => {
      throw new ApiError("offline", { kind: "network", retryable: true });
    });
    uploads.add([file()], ACCEPTED);
    await settle();
    expect(list()[0]?.failure).toEqual({ kind: "connection" });
  });

  it("stops a file on its way when removed, and everything when disposed", async () => {
    const signals: AbortSignal[] = [];
    const { uploads, list } = setup(
      (body) => opened(body, {}),
      (options) => {
        if (options.signal !== undefined) signals.push(options.signal);
        return new Promise<void>(() => undefined);
      },
    );
    uploads.add([file("1.pdf"), file("2.pdf")], ACCEPTED);
    await settle();
    uploads.remove(list()[0]?.localId ?? "");
    expect(signals[0]?.aborted).toBe(true);
    expect(list()).toHaveLength(1);

    uploads.dispose();
    expect(signals[1]?.aborted).toBe(true);
    expect(list()).toEqual([]);
    uploads.add([file("3.pdf")], ACCEPTED);
    expect(list()).toEqual([]);
  });
});
