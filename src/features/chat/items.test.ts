import { describe, expect, it } from "vitest";
import type { LiveTurn, Message, TurnRequest } from "../conversation";
import { newTurn } from "../conversation/turn";
import type { ResearchRun } from "../research/api";
import { conversationItems, shownRuns, turnsOfExchange } from "./items";

const AT = "2026-12-06T10:00:00+00:00";
const ME = "4fcdb152-8f5e-4a7d-9e95-a15dadad4e45";

function message(
  id: string,
  role: "user" | "assistant",
  content: string,
  parent: string | null,
): Message {
  return {
    id,
    parent_message_id: parent,
    role,
    author_user_id: ME,
    content,
    reasoning_content: null,
    stopped_by_user_id: null,
    branch_position: 1,
    branch_total: 1,
    branch_previous_id: null,
    branch_next_id: null,
    attachments: [],
    citations: [],
    citation_markers: [],
    diagrams: [],
    skills: [],
    report: null,
    memories: [],
    feedback: null,
    follow_ups: [],
    created_at: AT,
  };
}

function request(id: string, status: string, content: string): TurnRequest {
  return {
    id,
    thread_id: "thread",
    author_user_id: ME,
    kind: "send",
    mode: "queue",
    status,
    content,
    position: status === "pending" ? 1 : null,
    generation_id: status === "running" ? "generation" : null,
    skills: [],
    refusal: null,
    resume_at: null,
    created_at: AT,
  };
}

function turn(fields: Partial<LiveTurn> & Pick<LiveTurn, "key" | "content">): LiveTurn {
  return { ...newTurn({ threadId: "thread", kind: "send", ...fields }), ...fields };
}

const kinds = (items: ReturnType<typeof conversationItems>) =>
  items.map((item) => `${item.kind}:${item.key}`);

const NONE = {
  turns: [],
  running: null,
  queue: [],
  runs: [],
  edits: new Map<string, string>(),
};

describe("an exchange deleted while a turn of it is kept for its notice", () => {
  const before = [
    message("u1", "user", "Keep", null),
    message("a1", "assistant", "Kept", "u1"),
    message("u2", "user", "Delete me", "a1"),
  ];
  const deleted = before.slice(0, 2);

  /** What the screen shows once the exchange is gone from the thread and its turns are dismissed. */
  function afterDelete(messages: Message[], turns: LiveTurn[]) {
    const gone = new Set(turnsOfExchange(messages, turns, "u2").map((each) => each.key));
    return kinds(
      conversationItems({
        ...NONE,
        messages: deleted,
        turns: turns.filter((each) => !gone.has(each.key)),
      }),
    );
  }

  it("does not bring back a failed answer's words", () => {
    const failed = turn({ key: "k", content: "Delete me", phase: "failed", requestId: "r" });
    expect(kinds(conversationItems({ ...NONE, messages: before, turns: [failed] }))).toContain(
      "live-answer:k:answer",
    );
    expect(afterDelete(before, [failed])).toEqual(["message:u1", "message:a1"]);
  });

  it("does not bring back a truncated answer and its question", () => {
    const stored = [...before, message("a2", "assistant", "Cut short", "u2")];
    const truncated = turn({
      key: "k",
      content: "Delete me",
      phase: "done",
      truncated: true,
      messageId: "a2",
      requestId: "r",
    });
    expect(afterDelete(stored, [truncated])).toEqual(["message:u1", "message:a1"]);
  });

  it("leaves the turns of other exchanges alone", () => {
    const other = turn({ key: "o", content: "Keep", phase: "failed", requestId: "r0" });
    expect(turnsOfExchange(before, [other], "u2")).toEqual([]);
  });
});

describe("the conversation's items", () => {
  it("shows the stored path, and leaves out what a student never reads", () => {
    const items = conversationItems({
      ...NONE,
      messages: [
        message("u1", "user", "Hi", null),
        message("a1", "assistant", "Hello", "u1"),
        { ...message("n1", "user", "", "a1"), role: "system_note" },
      ],
    });
    expect(kinds(items)).toEqual(["message:u1", "message:a1"]);
  });

  it("shows a sent message and its answer from the live turn while it is written, never twice", () => {
    const running = request("r1", "running", "Why?");
    const live = turn({
      key: "k1",
      content: "Why?",
      phase: "answering",
      requestId: "r1",
      text: "Bec",
    });
    const items = conversationItems({
      ...NONE,
      // The thread was read again mid-answer: it holds the question and an empty answer.
      messages: [
        message("u1", "user", "Hi", null),
        message("a1", "assistant", "Hello", "u1"),
        message("u2", "user", "Why?", "a1"),
        message("a2", "assistant", "", "u2"),
      ],
      turns: [live],
      running,
    });
    expect(kinds(items)).toEqual([
      "message:u1",
      "message:a1",
      "live-user:k1:user",
      "live-answer:k1:answer",
    ]);
  });

  it("hands a finished turn to the stored answer, with its notice on that answer", () => {
    const done = turn({
      key: "k1",
      content: "Why?",
      phase: "done",
      truncated: true,
      messageId: "a2",
    });
    const items = conversationItems({
      ...NONE,
      messages: [message("u2", "user", "Why?", null), message("a2", "assistant", "Because", "u2")],
      turns: [done],
    });
    expect(kinds(items)).toEqual(["message:u2", "message:a2"]);
    expect(items[1]).toMatchObject({ kind: "message", notice: { key: "k1" } });
  });

  it("keeps a finished answer on screen while the thread, read mid-answer, holds it empty", () => {
    const done = turn({
      key: "k1",
      content: "Why?",
      phase: "done",
      messageId: "a2",
      text: "Because",
    });
    const stale = [message("u2", "user", "Why?", null), message("a2", "assistant", "", "u2")];
    for (const running of [request("r1", "running", "Why?"), null]) {
      const items = conversationItems({ ...NONE, messages: stale, turns: [done], running });
      expect(kinds(items)).toEqual(["message:u2", "live-answer:k1:answer"]);
    }
  });

  it("keeps a failed turn the thread does not hold, with its words once", () => {
    const failed = turn({ key: "k1", content: "Why?", phase: "failed", requestId: "r1" });
    const stored = conversationItems({
      ...NONE,
      messages: [message("u2", "user", "Why?", null)],
      turns: [failed],
    });
    expect(kinds(stored)).toEqual(["message:u2", "live-answer:k1:answer"]);

    const unstored = conversationItems({ ...NONE, messages: [], turns: [failed] });
    expect(kinds(unstored)).toEqual(["live-user:k1:user", "live-answer:k1:answer"]);
  });

  it("shows a regenerated answer without repeating the question", () => {
    const again = turn({
      key: "k1",
      content: "",
      kind: "regenerate",
      phase: "answering",
      requestId: "r1",
    });
    const items = conversationItems({
      ...NONE,
      messages: [message("u1", "user", "Hi", null), message("a1", "assistant", "", "u1")],
      turns: [again],
      running: request("r1", "running", ""),
    });
    expect(kinds(items)).toEqual(["message:u1", "live-answer:k1:answer"]);
  });

  it("replaces an edited message and what followed it while the edit is answered", () => {
    const edit = turn({ key: "k1", content: "Hi, again", kind: "edit", phase: "preparing" });
    const items = conversationItems({
      ...NONE,
      messages: [
        message("u1", "user", "First", null),
        message("a1", "assistant", "One", "u1"),
        message("u2", "user", "Hi", "a1"),
        message("a2", "assistant", "Hello", "u2"),
      ],
      turns: [edit],
      edits: new Map([["k1", "u2"]]),
    });
    expect(kinds(items)).toEqual([
      "message:u1",
      "message:a1",
      "live-user:k1:user",
      "live-answer:k1:answer",
    ]);
  });

  it("keeps an edit's old version hidden between its end and the thread being read again", () => {
    const edit = turn({
      key: "k1",
      content: "Hi, again",
      kind: "edit",
      phase: "done",
      messageId: "a3",
    });
    const items = conversationItems({
      ...NONE,
      messages: [message("u2", "user", "Hi", null), message("a2", "assistant", "Hello", "u2")],
      turns: [edit],
      edits: new Map([["k1", "u2"]]),
    });
    expect(kinds(items)).toEqual(["live-user:k1:user", "live-answer:k1:answer"]);
  });

  it("shows waiting messages from the thread's queue once, not as live turns too", () => {
    const waiting = request("r2", "pending", "Next");
    const followed = turn({ key: "k2", content: "Next", phase: "waiting", requestId: "r2" });
    const items = conversationItems({
      ...NONE,
      messages: [message("u1", "user", "Hi", null), message("a1", "assistant", "Hello", "u1")],
      turns: [followed],
      queue: [waiting],
    });
    expect(kinds(items)).toEqual(["message:u1", "message:a1", "queued:r2"]);
  });

  it("shows a send the queue lists before its own stream names it once, as the waiting message", () => {
    const waiting = request("r2", "pending", "Next");
    const unnamed = turn({ key: "k2", content: "Next", phase: "submitting" });
    const items = conversationItems({
      ...NONE,
      messages: [message("u1", "user", "Hi", null), message("a1", "assistant", "Hello", "u1")],
      turns: [unnamed],
      queue: [waiting],
    });
    expect(kinds(items)).toEqual(["message:u1", "message:a1", "queued:r2"]);
  });

  it("puts Deep research runs last, each once", () => {
    const run: ResearchRun = {
      id: "run1",
      thread_id: "thread",
      user_id: ME,
      status: "running",
      query: "Compare",
      batches_completed: 2,
      message_id: null,
      cancel_requested: false,
    };
    const items = conversationItems({
      ...NONE,
      messages: [message("u1", "user", "Hi", null)],
      runs: [run, run],
    });
    expect(kinds(items)).toEqual(["message:u1", "run:run:run1"]);
  });
});

describe("the runs shown", () => {
  const base: ResearchRun = {
    id: "a",
    thread_id: "thread",
    user_id: ME,
    status: "running",
    query: "Q",
    batches_completed: 0,
    message_id: null,
    cancel_requested: false,
  };

  it("lists the thread's working runs, then those that ended here and it no longer lists", () => {
    const working = { ...base, id: "a" };
    const ended = { ...base, id: "b", status: "cancelled" };
    expect(
      shownRuns([working], [ended, { ...working, status: "completed" }]).map((run) => run.id),
    ).toEqual(["a", "b"]);
  });
});

describe("another member's turn followed while it answers", () => {
  it("shows the question once when the thread, as read, holds it without an answer yet", () => {
    // A member opens a shared thread while another member's answer is written: the read holds the
    // question, not yet the answer's message, and the turn followed from the activity stream carries the
    // same words (Study Groups, CI 2026-12-08: the question showed twice).
    const items = conversationItems({
      ...NONE,
      messages: [message("u1", "user", "Who has the lab notes?", null)],
      turns: [
        turn({
          key: "r1",
          requestId: "r1",
          content: "Who has the lab notes?",
          phase: "answering",
          text: "Lina",
        }),
      ],
      running: request("r1", "running", "Who has the lab notes?"),
    });
    expect(kinds(items)).toEqual(["live-user:r1:user", "live-answer:r1:answer"]);
  });
});
