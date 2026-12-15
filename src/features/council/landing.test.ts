import { describe, expect, it } from "vitest";
import { ApiError, type ApiClient, type RequestOptions } from "../../lib/api";
import type { z } from "../../lib/api/zod";
import { councilLanding } from "./landing";

const SESSION = "6d1f0000-0000-4000-8000-0000000000c1";
const THREAD = "6d1f0000-0000-4000-8000-000000000002";

const unused = () => Promise.reject(new Error("unused"));

function clientOf(answer: () => Promise<unknown>): ApiClient {
  return {
    request: <Schema extends z.ZodType>(call: RequestOptions<Schema>) =>
      answer().then((value) => call.schema.parse(value)),
    requestPage: unused,
    requestBytes: unused,
    upload: unused,
    putToStorage: unused,
    readFromStorage: unused,
    readFileFromStorage: unused,
    stream: () => ({ close: () => undefined, lastEventId: null }),
    turnStream: () => ({ close: () => undefined, lastEventId: null }),
  };
}

const session = (threadId: string | null) => ({
  id: SESSION,
  thread_id: threadId,
  user_id: null,
  status: "completed",
  question: "Q",
  message_id: null,
});

describe("where an old Council address lands (D40)", () => {
  it("leads to the session's thread", async () => {
    await expect(
      councilLanding(
        clientOf(() => Promise.resolve(session(THREAD))),
        SESSION,
      ),
    ).resolves.toEqual({ to: "/chat/$threadId", params: { threadId: THREAD } });
  });

  it("leads to a new chat for a session with no thread (one from before Council was a Chat mode)", async () => {
    await expect(
      councilLanding(
        clientOf(() => Promise.resolve(session(null))),
        SESSION,
      ),
    ).resolves.toEqual({ to: "/" });
  });

  it("leads to a new chat when the session cannot be read (not the reader's, or gone)", async () => {
    const refused = new ApiError("not found", { kind: "http", status: 404, retryable: false });
    await expect(
      councilLanding(
        clientOf(() => Promise.reject(refused)),
        SESSION,
      ),
    ).resolves.toEqual({ to: "/" });
  });

  it("lets a navigation away abort the read rather than redirect", async () => {
    const aborted = Object.assign(new Error("aborted"), { name: "AbortError" });
    await expect(
      councilLanding(
        clientOf(() => Promise.reject(aborted)),
        SESSION,
      ),
    ).rejects.toBe(aborted);
  });
});
