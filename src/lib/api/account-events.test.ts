import { describe, expect, it, vi } from "vitest";
import { onAccountEvent, publishAccountEvent } from "./account-events";

describe("the account's events, shared in a tab", () => {
  it("reaches every listener until it stops listening", () => {
    const first = vi.fn<() => void>();
    const second = vi.fn<() => void>();
    const stopFirst = onAccountEvent(first);
    const stopSecond = onAccountEvent(second);
    publishAccountEvent({ event: "council_stage", data: "{}" });
    stopFirst();
    publishAccountEvent({ event: "council_stage", data: "{}" });
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(2);
    stopSecond();
  });

  it("keeps a failing listener from keeping the event from the others", () => {
    const after = vi.fn<() => void>();
    const stopFailing = onAccountEvent(() => {
      throw new Error("listener fault");
    });
    const stopAfter = onAccountEvent(after);
    expect(() => publishAccountEvent({ event: "council_stage", data: "{}" })).not.toThrow();
    expect(after).toHaveBeenCalledTimes(1);
    stopFailing();
    stopAfter();
  });
});
