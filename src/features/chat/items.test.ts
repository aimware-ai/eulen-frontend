import { describe, expect, it } from "vitest";
import type { LiveTurn, Message, TurnRequest } from "../conversation";
import { newTurn } from "../conversation/turn";
import type { CouncilSession } from "../council/api";
import type { ResearchRun } from "../research/api";
import type { FollowedRun } from "../research/follow-store";
import { conversationItems, handOver, jobsShown, shownRuns, turnsOfExchange } from "./items";

const AT = "2026-12-06T10:00:00+00:00";
const LATER = "2026-12-06T10:05:00+00:00";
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
    research_run_id: null,
    research_query: null,
    council_session_id: null,
    council_question: null,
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
  return {
    ...newTurn({ threadId: "thread", kind: "send", ...fields }),
    // The backend names a request and says when it took it together.
    requestedAt: fields.requestId === undefined || fields.requestId === null ? null : AT,
    ...fields,
  };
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

/** A Deep research run asked at `at`, or queued with no time yet. */
const research = (id: string, at: string | null): ResearchRun => ({
  id,
  thread_id: "thread",
  user_id: ME,
  status: at === null ? "queued" : "running",
  query: "Q",
  batches_completed: 0,
  message_id: null,
  cancel_requested: false,
  started_at: at,
});

/** A Council session asked at `at`. */
const council = (id: string, at: string): CouncilSession => ({
  id,
  thread_id: "thread",
  user_id: ME,
  status: "running",
  question: null,
  message_id: null,
  cancel_requested: false,
  created_at: at,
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

  it("orders Deep research runs and Council sessions by when each was asked, not by kind", () => {
    const items = conversationItems({
      ...NONE,
      messages: [message("u1", "user", "Hi", null)],
      runs: [
        research("r2", "2026-12-15T10:05:00Z"),
        research("r1", "2026-12-15T10:00:00Z"),
        // Queued, so the backend gives it no time yet: after the others, in the thread's order.
        research("r3", null),
      ],
      sessions: [council("c1", "2026-12-15T10:02:00Z"), council("c2", "2026-12-15T10:07:00Z")],
    });
    expect(kinds(items)).toEqual([
      "message:u1",
      "run:run:r1",
      "council:council:c1",
      "run:run:r2",
      "council:council:c2",
      "run:run:r3",
    ]);
  });
});

describe("a job whose end named no answer (eulen-backend #198)", () => {
  it("hands over to the answer the thread names for it once delivered, by its id", () => {
    const session = council("c1", "2026-12-15T10:02:00Z");
    const followed = {
      c1: {
        outcome: { kind: "done" as const, messageId: null },
        report: "",
        revealed: true,
      },
    };
    // Not delivered yet: the session keeps its place.
    expect(handOver([session], [], followed).runs).toEqual([session]);
    const answer = {
      ...message("a1", "assistant", "Weighed.", null),
      council_session_id: "c1",
    };
    expect(handOver([session], [answer], followed).runs).toEqual([]);
  });
});

/** A job followed to its end, its answer revealed or not yet. */
function following(
  id: string,
  messageId: string,
  report: string,
  revealed: boolean,
): Parameters<typeof handOver>[2] {
  return { [id]: { outcome: { kind: "done", messageId }, report, revealed } };
}

describe("the thread's jobs, both kinds together", () => {
  it("keeps each in its place while its answer is revealed there, then hands over to the stored one", () => {
    const run = {
      ...research("r1", "2026-12-15T10:00:00Z"),
      status: "completed",
      message_id: "m1",
    };
    const session = {
      ...council("c1", "2026-12-15T10:02:00Z"),
      status: "completed",
      message_id: "m2",
    };
    const stored = [
      message("m1", "assistant", "The report.", null),
      message("m2", "assistant", "The answer.", null),
    ];
    const shown = jobsShown({
      messages: stored,
      runs: [run],
      sessions: [session],
      followedRuns: following("r1", "m1", "The report.", false),
      followedSessions: following("c1", "m2", "The answer.", false),
    });
    expect(shown.runs).toEqual([run]);
    expect(shown.sessions).toEqual([session]);
    // Both answers wait behind their job, in one set: neither is shown twice.
    expect(shown.revealing).toEqual(new Set(["m1", "m2"]));
    expect(
      kinds(conversationItems({ ...NONE, messages: stored, ...shown, revealing: shown.revealing })),
    ).toEqual(["run:run:r1", "council:council:c1"]);

    const handedOver = jobsShown({
      messages: stored,
      runs: [run],
      sessions: [session],
      followedRuns: following("r1", "m1", "The report.", true),
      followedSessions: following("c1", "m2", "The answer.", true),
    });
    expect(handedOver).toEqual({ runs: [], sessions: [], revealing: new Set() });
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

const stored = (content: string) => [message("report", "assistant", content, null)];
const shown = (result: ReturnType<typeof handOver>) => ({
  runs: result.runs.map((each) => each.id),
  revealing: [...result.revealing],
});

describe("a report handed over from its run to its stored message", () => {
  const REPORT = "Mitosis separates the chromosomes.";
  const run: ResearchRun = {
    id: "run",
    thread_id: "thread",
    user_id: ME,
    status: "completed",
    query: "Q",
    batches_completed: 2,
    message_id: "report",
    cancel_requested: false,
  };
  const follow = (fields: Partial<FollowedRun>): Record<string, FollowedRun> => ({
    run: {
      trail: { steps: [], cursor: 0, stale: false },
      report: REPORT,
      revealFrom: 0,
      revealFor: 1_200,
      revealed: false,
      outcome: { kind: "done", messageId: "report" },
      settled: true,
      connection: "closed",
      unavailable: false,
      ...fields,
    },
  });

  it("keeps the run in place, and its stored message behind it, while the report is revealed", () => {
    expect(shown(handOver([run], stored(REPORT), follow({})))).toEqual({
      runs: ["run"],
      revealing: ["report"],
    });
    const items = conversationItems({
      ...NONE,
      messages: stored(REPORT),
      runs: [run],
      revealing: new Set(["report"]),
    });
    expect(kinds(items)).toEqual(["run:run:run"]);
  });

  it("hands over once the reveal has ended and the thread holds the report", () => {
    expect(shown(handOver([run], stored(REPORT), follow({ revealed: true })))).toEqual({
      runs: [],
      revealing: [],
    });
    // Revealed, but the thread not read again yet: the run still shows it.
    expect(shown(handOver([run], [], follow({ revealed: true })))).toEqual({
      runs: ["run"],
      revealing: ["report"],
    });
  });

  it("hands over at once when the words that arrived are not the whole stored report", () => {
    const partial = follow({ report: "Mitosis separates" });
    expect(shown(handOver([run], stored(REPORT), partial))).toEqual({ runs: [], revealing: [] });
  });

  it("shows a finished run nobody here followed only until its report is in the thread", () => {
    expect(shown(handOver([run], [], {}))).toEqual({ runs: ["run"], revealing: [] });
    expect(shown(handOver([run], stored(REPORT), {}))).toEqual({ runs: [], revealing: [] });
  });

  it("keeps a run that stopped or failed, with its trail", () => {
    const stopped = { ...run, status: "cancelled", message_id: null };
    expect(
      shown(handOver([stopped], [], follow({ report: "", outcome: { kind: "stopped" } }))),
    ).toEqual({ runs: ["run"], revealing: [] });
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

  it("shows the exchange once when the thread, read again, holds its answer before the turn has ended", () => {
    // Read again once the answer is stored, the thread no longer lists the turn running, while the turn
    // followed from the first read has not heard its end yet (CI 2026-12-22, Firefox: the question and
    // its answer showed twice, the second answer still "Working on it").
    const items = conversationItems({
      ...NONE,
      messages: [
        message("u1", "user", "Who has the lab notes?", null),
        message("a1", "assistant", "Lina has them.", "u1"),
      ],
      turns: [
        turn({ key: "r1", requestId: "r1", content: "Who has the lab notes?", phase: "answering" }),
      ],
    });
    expect(kinds(items)).toEqual(["message:u1", "message:a1"]);
  });

  it("shows the exchange once when the thread holds its answer and still lists the turn running", () => {
    // Read between the answer being stored and the turn being closed (CI 2026-12-23, Firefox).
    const items = conversationItems({
      ...NONE,
      messages: [
        message("u1", "user", "Who has the lab notes?", null),
        message("a1", "assistant", "Lina has them.", "u1"),
      ],
      turns: [
        turn({ key: "r1", requestId: "r1", content: "Who has the lab notes?", phase: "answering" }),
      ],
      running: request("r1", "running", "Who has the lab notes?"),
    });
    expect(kinds(items)).toEqual(["message:u1", "message:a1"]);
  });

  it.each([
    ["with an empty answer", [message("a1", "assistant", "", "u1")]],
    ["without an answer", []],
  ])(
    "shows the exchange once when the turn has ended and the thread, read before, holds it %s",
    (_held, answer) => {
      // The activity stream says nothing runs any more, the messages are still those read while the
      // answer was written, and the turn's own stream has not ended (CI 2026-12-27, Firefox).
      const items = conversationItems({
        ...NONE,
        messages: [message("u1", "user", "Who has the lab notes?", null), ...answer],
        turns: [
          turn({
            key: "r1",
            requestId: "r1",
            content: "Who has the lab notes?",
            phase: "answering",
          }),
        ],
      });
      expect(kinds(items)).toEqual(["live-user:r1:user", "live-answer:r1:answer"]);
    },
  );

  it("shows a send of this tab once when it has ended and the thread holds its answer empty", () => {
    const items = conversationItems({
      ...NONE,
      messages: [message("u1", "user", "Why?", null), message("a1", "assistant", "", "u1")],
      turns: [turn({ key: "local", requestId: "r1", content: "Why?", phase: "answering" })],
    });
    expect(kinds(items)).toEqual(["live-user:local:user", "live-answer:local:answer"]);
  });

  it("shows a regenerated answer once when it has ended and the thread holds it empty", () => {
    const items = conversationItems({
      ...NONE,
      messages: [message("u1", "user", "Why?", null), message("a2", "assistant", "", "u1")],
      turns: [
        turn({
          key: "local",
          requestId: "r1",
          kind: "regenerate",
          content: "",
          phase: "answering",
        }),
      ],
    });
    expect(kinds(items)).toEqual(["message:u1", "live-answer:local:answer"]);
  });

  it.each([
    ["a send of this tab", "local"],
    ["another member's", "r2"],
  ])("still shows a question asked again beside the unanswered one: %s", (_whose, key) => {
    const sources = {
      ...NONE,
      messages: [message("u1", "user", "Why?", null)],
      turns: [
        turn({ key, requestId: "r2", requestedAt: LATER, content: "Why?", phase: "answering" }),
      ],
    };
    const expected = ["message:u1", `live-user:${key}:user`, `live-answer:${key}:answer`];
    expect(kinds(conversationItems(sources))).toEqual(expected);
    const running = { ...request("r2", "running", "Why?"), created_at: LATER };
    expect(kinds(conversationItems({ ...sources, running }))).toEqual(expected);
  });

  it.each([
    ["with an empty answer", [message("a1", "assistant", "", "u1")]],
    ["without an answer", []],
  ])("shows an exchange held %s once when the next turn is already running", (_held, answer) => {
    // The backend starts the next waiting turn before it says the last one ended.
    const first = turn({ key: "r1", requestId: "r1", content: "Why?", phase: "answering" });
    const sources = {
      ...NONE,
      messages: [message("u1", "user", "Why?", null), ...answer],
      running: { ...request("r2", "running", "How?"), created_at: LATER },
    };
    const expected = ["live-user:r1:user", "live-answer:r1:answer"];
    expect(kinds(conversationItems({ ...sources, turns: [first] }))).toEqual(expected);
    const next = { key: "r2", requestId: "r2", requestedAt: LATER, phase: "answering" } as const;
    expect(
      kinds(conversationItems({ ...sources, turns: [first, turn({ ...next, content: "How?" })] })),
    ).toEqual([...expected, "live-user:r2:user", "live-answer:r2:answer"]);
    expect(
      kinds(
        conversationItems({
          ...sources,
          turns: [first, turn({ ...next, kind: "regenerate", content: "" })],
        }),
      ),
    ).toEqual([...expected, "live-answer:r2:answer"]);
  });

  it("shows a question being answered once, though it is stamped just before its request", () => {
    const items = conversationItems({
      ...NONE,
      messages: [message("u1", "user", "Why?", null), message("a1", "assistant", "", "u1")],
      turns: [
        turn({
          key: "r1",
          requestId: "r1",
          requestedAt: LATER,
          content: "Why?",
          phase: "answering",
        }),
      ],
      running: { ...request("r1", "running", "Why?"), created_at: LATER },
    });
    expect(kinds(items)).toEqual(["live-user:r1:user", "live-answer:r1:answer"]);
  });

  it("keeps a question whose answer is written again when the same words are sent after it", () => {
    const items = conversationItems({
      ...NONE,
      messages: [message("u1", "user", "Why?", null), message("a1", "assistant", "", "u1")],
      turns: [
        turn({ key: "r1", requestId: "r1", kind: "regenerate", content: "", phase: "answering" }),
        turn({
          key: "local",
          requestId: "r2",
          requestedAt: LATER,
          content: "Why?",
          phase: "answering",
        }),
      ],
    });
    expect(kinds(items)).toEqual([
      "message:u1",
      "live-answer:r1:answer",
      "live-user:local:user",
      "live-answer:local:answer",
    ]);
  });

  it("shows the second of two equal questions while it is answered, after the first's answer", () => {
    // Both sent from this tab behind another turn: the first one's stored question is stamped when it
    // starts, later than the second was asked, and is not the second's.
    const question = { ...message("u1", "user", "Go on", null), created_at: LATER };
    const items = conversationItems({
      ...NONE,
      messages: [question, message("a1", "assistant", "More.", "u1")],
      turns: [turn({ key: "local", requestId: "r2", content: "Go on", phase: "answering" })],
      running: request("r2", "running", "Go on"),
    });
    expect(kinds(items)).toEqual([
      "message:u1",
      "message:a1",
      "live-user:local:user",
      "live-answer:local:answer",
    ]);
  });

  it("still shows a running turn whose words repeat a question answered before it was asked", () => {
    const items = conversationItems({
      ...NONE,
      messages: [message("u1", "user", "Again?", null), message("a1", "assistant", "Yes.", "u1")],
      turns: [
        turn({
          key: "r2",
          requestId: "r2",
          requestedAt: LATER,
          content: "Again?",
          phase: "answering",
        }),
      ],
      running: { ...request("r2", "running", "Again?"), created_at: LATER },
    });
    expect(kinds(items)).toEqual([
      "message:u1",
      "message:a1",
      "live-user:r2:user",
      "live-answer:r2:answer",
    ]);
  });

  it("still shows a send of this tab whose words repeat the last stored question", () => {
    // Its own key, not the thread's: a new question, however alike, is never taken for one answered.
    const items = conversationItems({
      ...NONE,
      messages: [message("u1", "user", "Again?", null), message("a1", "assistant", "Yes.", "u1")],
      turns: [
        turn({
          key: "local",
          requestId: "r2",
          requestedAt: LATER,
          content: "Again?",
          phase: "answering",
        }),
      ],
    });
    expect(kinds(items)).toEqual([
      "message:u1",
      "message:a1",
      "live-user:local:user",
      "live-answer:local:answer",
    ]);
  });
});
