import { describe, expect, it } from "vitest";
import type { ApiClient, RequestOptions } from "../../lib/api";
import type { z } from "../../lib/api/zod";
import { fetchReports } from "./api";

const unused = () => Promise.reject(new Error("unused"));

/** A client that answers every request with `body`, checked by the request's own schema. */
function answering(body: unknown): ApiClient {
  return {
    request: <Schema extends z.ZodType>(call: RequestOptions<Schema>) =>
      Promise.resolve(call.schema.parse(body)),
    requestPage: unused,
    requestBytes: unused,
    upload: unused,
    putToStorage: unused,
    readFromStorage: unused,
    readFileFromStorage: unused,
    stream: () => {
      throw new Error("unused");
    },
    turnStream: () => {
      throw new Error("unused");
    },
  };
}

const report = (resolution: string | null) => ({
  id: "6f1e1c2a-5b0f-4a59-9a65-0e7c9d1a2b31",
  group_id: "1b0f3c55-8c4e-4f6e-9a2d-3e5f7a9b1c2d",
  thread_id: "2c1f4d66-9d5f-4a7f-8b3e-4f6a8b0c2d3e",
  message_id: "3d2a5e77-ae6a-4b80-9c4f-5a7b9c1d3e4f",
  reporter_user_id: "4e3b6f88-bf7b-4c91-8d5a-6b8c0d2e4f5a",
  reported_user_id: "5f4c7a99-c08c-4da2-9e6b-7c9d1e3f5a6b",
  note: null,
  resolution,
  resolved_at: resolution === null ? null : "2026-12-14T10:00:00Z",
  created_at: "2026-12-13T10:00:00Z",
  message_text: null,
  thread_title: null,
});

describe("a group's reports", () => {
  it("read a closed report whose outcome the backend cannot read, instead of failing the list", async () => {
    const reports = await fetchReports(
      answering([report("unknown"), report("dismissed"), report(null)]),
      "1b0f3c55-8c4e-4f6e-9a2d-3e5f7a9b1c2d",
    );
    expect(reports.map((each) => each.resolution)).toEqual(["unknown", "dismissed", null]);
  });
});
