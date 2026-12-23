import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ThreadDetail } from "../conversation";

const me = vi.fn<() => { id: string; role: string } | undefined>();
vi.mock("../preferences/usePreferences", () => ({ useMe: () => ({ data: me() }) }));
const { useMissedOffer } = await import("./missed");

/** Only what the offer reads; the rest of a conversation does not matter to it. */
function conversation(
  thread: Partial<ThreadDetail["thread"]>,
  messages: readonly { role: string; skills?: readonly string[] }[],
): ThreadDetail {
  const detail = {
    thread: { creator_user_id: "me", study_group_id: null, course_id: null, ...thread },
    messages: messages.map((message, index) => ({ id: `m${index}`, skills: [], ...message })),
  };
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- A part of a conversation, for a test.
  return detail as unknown as ThreadDetail;
}

const offer = (detail: ThreadDetail | undefined) =>
  renderHook(() => useMissedOffer(detail)).result.current;
const ask = { role: "user" };
const answer = { role: "assistant" };

describe("offering to go over what was missed", () => {
  beforeEach(() => me.mockReturnValue({ id: "me", role: "student" }));

  it("is in the menu of a student's own private conversation, and nobody else's", () => {
    expect(offer(conversation({}, [ask, answer]))).toEqual({ newest: "m1", suggested: false });
    const none = { newest: null, suggested: false };
    expect(offer(undefined)).toEqual(none);
    expect(offer(conversation({}, []))).toEqual(none);
    expect(offer(conversation({ study_group_id: "g" }, [ask, answer]))).toEqual(none);
    expect(offer(conversation({ creator_user_id: "other" }, [ask, answer]))).toEqual(none);
    me.mockReturnValue({ id: "me", role: "lecturer" });
    expect(offer(conversation({}, [ask, answer]))).toEqual(none);
  });

  it("is suggested under an answer once they are studying: a course, or Teach-back", () => {
    const twice = [ask, answer, ask, answer];
    expect(offer(conversation({}, twice)).suggested).toBe(false);
    expect(offer(conversation({ course_id: "c" }, twice)).suggested).toBe(true);
    expect(offer(conversation({ course_id: "c" }, [ask, answer])).suggested).toBe(false);
    const explained = [{ ...ask, skills: ["teach-back"] }, answer, ask, answer];
    expect(offer(conversation({}, explained)).suggested).toBe(true);
  });
});
