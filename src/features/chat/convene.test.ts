import { createIntl } from "react-intl";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../../lib/api";
import { LOCALES } from "../../lib/i18n/locales";
import { MESSAGES } from "../../lib/i18n/messages";
import type { CouncilSession } from "../council/api";
import { conveneCouncil, conveneState, type ConveneSteps } from "./convene";
import { failureToast } from "./failures";
import type { OpenThread } from "./run-thread";

const THREAD = "6d1f0000-0000-4000-8000-000000000002";
const SESSION: CouncilSession = {
  id: "6d1f0000-0000-4000-8000-0000000000c1",
  thread_id: THREAD,
  user_id: null,
  status: "queued",
  question: "Q",
  message_id: null,
  cancel_requested: false,
};
const INPUT = { question: "Q", skills: [] };
const OPEN: OpenThread = { id: THREAD, course: null, own: true };

/** A toast's Try again, as the composer gives it. */
function retry() {
  return undefined;
}

const unavailable = () =>
  new ApiError("unavailable", { kind: "http", status: 503, retryable: true });

function steps(start: ConveneSteps["start"]) {
  return {
    createThread: vi.fn<ConveneSteps["createThread"]>(() => Promise.resolve({ id: THREAD })),
    fileThread: vi.fn<ConveneSteps["fileThread"]>(() => Promise.resolve()),
    start: vi.fn<ConveneSteps["start"]>(start),
    onStarted: vi.fn<ConveneSteps["onStarted"]>(),
  };
}

describe("asking Council from the composer (D40)", () => {
  it("makes a new chat's thread once, and Try again reuses it, with the key of a request unanswered", async () => {
    const state = conveneState();
    // No answer came back: the session may exist, so Try again must be the same request.
    const lost = new ApiError("lost", { kind: "network", retryable: true });
    const failing = steps(() => Promise.reject(lost));
    await expect(conveneCouncil(state, failing, null, INPUT, null)).rejects.toBeInstanceOf(
      ApiError,
    );
    expect(failing.createThread).toHaveBeenCalledOnce();
    // Refused: nothing that follows a start happened (the draft stays in the new chat).
    expect(failing.onStarted).not.toHaveBeenCalled();
    const firstKey = failing.start.mock.calls[0]?.[2];

    const taken = steps(() => Promise.resolve(SESSION));
    await expect(conveneCouncil(state, taken, null, INPUT, null)).resolves.toBe(SESSION);
    expect(taken.createThread).not.toHaveBeenCalled();
    expect(taken.start).toHaveBeenCalledWith(THREAD, INPUT, firstKey);
    expect(taken.onStarted).toHaveBeenCalledWith(THREAD, SESSION, true);
  });

  it("asks anew after the backend refused for now (503 releases what it held), in the same thread", async () => {
    const state = conveneState();
    const refused = steps(() => Promise.reject(unavailable()));
    await expect(conveneCouncil(state, refused, null, INPUT, null)).rejects.toBeInstanceOf(
      ApiError,
    );
    const taken = steps(() => Promise.resolve(SESSION));
    await conveneCouncil(state, taken, null, INPUT, null);
    expect(taken.createThread).not.toHaveBeenCalled();
    expect(taken.start.mock.calls[0]?.[0]).toBe(THREAD);
    expect(taken.start.mock.calls[0]?.[2]).not.toBe(refused.start.mock.calls[0]?.[2]);
  });

  it("asks in the thread shown, making none, and a new question gets a new key", async () => {
    const state = conveneState();
    const taken = steps(() => Promise.resolve(SESSION));
    await conveneCouncil(state, taken, OPEN, INPUT, null);
    await conveneCouncil(state, taken, OPEN, { question: "Another", skills: [] }, null);
    expect(taken.createThread).not.toHaveBeenCalled();
    expect(taken.onStarted).toHaveBeenCalledWith(THREAD, SESSION, false);
    const [first, second] = taken.start.mock.calls.map((call) => call[2]);
    expect(first).not.toBe(second);
  });
});

describe("a refused start's words", () => {
  const intl = createIntl({ locale: LOCALES.en.intlLocale, messages: MESSAGES.en });

  it("says the backend's own reason without Try again when it is not the plan's or not postable", () => {
    for (const status of [403, 404]) {
      const refused = new ApiError("refused", {
        kind: "http",
        status,
        retryable: false,
        serverMessage: "Council isn’t part of your plan.",
      });
      const said = failureToast(refused, intl, "Council couldn’t start", retry);
      expect(said).toMatchObject({
        title: "Council couldn’t start",
        description: "Council isn’t part of your plan.",
      });
      expect(said.action).toBeUndefined();
    }
  });

  it("offers Try again when the service is briefly unavailable", () => {
    const said = failureToast(unavailable(), intl, "Council couldn’t start", retry);
    expect(said.action?.label).toBe("Try again");
  });
});
