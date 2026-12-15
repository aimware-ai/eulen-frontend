import { describe, expect, it } from "vitest";
import { ApiError } from "./errors";
import { RequestKey } from "./requestKey";

const http = (status: number) =>
  new ApiError("refused", { kind: "http", status, retryable: false });

describe("RequestKey", () => {
  it("keeps one key for the same request, and gives another request its own", () => {
    const keys = new RequestKey();
    const first = keys.for("question");
    expect(keys.for("question")).toBe(first);
    expect(keys.for("another question")).not.toBe(first);
  });

  it("keeps the key when no answer came back, so Try again is the same request", () => {
    const keys = new RequestKey();
    const first = keys.for("question");
    keys.failed(new ApiError("offline", { kind: "network", retryable: true }));
    expect(keys.for("question")).toBe(first);
    keys.failed(new ApiError("slow", { kind: "timeout", retryable: true }));
    expect(keys.for("question")).toBe(first);
    keys.failed(new TypeError("failed to fetch"));
    expect(keys.for("question")).toBe(first);
    // The same key still under way on the server: keep it.
    keys.failed(http(409));
    expect(keys.for("question")).toBe(first);
  });

  it("spends the key once the server has answered, so Try again is a real second attempt", () => {
    const keys = new RequestKey();
    const first = keys.for("question");
    keys.failed(http(503));
    const second = keys.for("question");
    expect(second).not.toBe(first);
    keys.done();
    expect(keys.for("question")).not.toBe(second);
  });
});
