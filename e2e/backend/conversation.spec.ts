/// <reference lib="dom" />
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import {
  answerCalls,
  dropConnection,
  engineState,
  expectOnlyGrew,
  newStudent,
  onPlan,
  openDriver,
  providerScript,
  recordApi,
  storedThread,
  turnLog,
  waitForPhase,
  waitForTokens,
} from "./backend";

/**
 * The conversation engine (`src/features/conversation`) against a real eulen-backend: sending a
 * turn, its answer streaming, stopping it, and following it across a dropped connection
 * (FRONTEND_TECH_STACK.md §4.2). Each test signs in a new student and opens a new thread through the
 * engine's driver page (`/preview/engine`). The answers come from the scripted provider
 * (`e2e/backend-stack/provider/server.mjs`): numbered tokens, 150 ms apart, so a test knows the whole
 * answer, can tell a token repeated or missing, and has time to stop or drop it midway.
 */

const script = await providerScript();

test.skip(
  script === null,
  "needs the scripted provider of e2e/backend-stack (a real provider's answers are not known in advance)",
);

const answer = script?.answer ?? "";
const tokens = script?.tokens ?? [];

/** The path a turn is submitted to. */
const messagesPath = (threadId: string) => `/v1/threads/${threadId}/messages`;

test("sending: one submission, accepted, answered and stored", async ({ page }) => {
  const student = await newStudent();
  const requests = recordApi(page);
  await openDriver(page, student);
  const threadId = await page.evaluate(() => window.eulenEngine!.createThread());
  const nonce = randomUUID();
  const content = `Hello, Eulen (${nonce})`;

  const key = await page.evaluate((text) => window.eulenEngine!.send(text), content);
  const done = await waitForPhase(page, key, "done");

  // One submission, carrying the turn's key as its Idempotency-Key.
  const submissions = requests.filter(
    (request) => request.method === "POST" && request.path === messagesPath(threadId),
  );
  expect(submissions).toHaveLength(1);
  expect(submissions[0]?.headers["idempotency-key"]).toBe(key);

  // `accepted` named the submission and its answer; the answer then arrived and finished.
  const log = await turnLog(page, key);
  expect(log[0]?.phase).toBe("submitting");
  expect(log.some((turn) => turn.phase === "answering")).toBe(true);
  expect(done.requestId).not.toBeNull();
  expect(done.generationId).not.toBeNull();
  expect(done.messageId).not.toBeNull();
  expect(done.text).toBe(answer);
  expect(done.failure).toBeNull();

  // The engine read the thread again once the turn finished, and shows what is stored.
  await expect
    .poll(async () =>
      (await engineState(page)).messages.map((message) => [message.role, message.content]),
    )
    .toEqual([
      ["user", content],
      ["assistant", answer],
    ]);
  const stored = await storedThread(student, threadId);
  expect(stored.messages.map((message) => [message.id, message.role, message.content])).toEqual([
    [done.questionId, "user", content],
    [done.messageId, "assistant", answer],
  ]);
  expect(stored.turns).toEqual({ running: null, queue: [] });
  // The finished turn handed over to the thread, with nothing to tell.
  expect((await engineState(page)).turns).toEqual([]);

  // The backend asked the provider for this answer once.
  expect((await answerCalls(nonce)).map((call) => call.outcome)).toEqual(["complete"]);
});

test("streaming: the answer arrives word by word, in order, each word once", async ({ page }) => {
  const student = await newStudent();
  await openDriver(page, student);
  await page.evaluate(() => window.eulenEngine!.createThread());
  const nonce = randomUUID();

  const key = await page.evaluate((text) => window.eulenEngine!.send(text), `Stream ${nonce}`);
  await waitForPhase(page, key, "done");

  const log = await turnLog(page, key);
  const answering = log.filter((turn) => turn.phase === "answering");
  // Incremental, not whole at the end: the page saw the answer at many lengths on its way.
  expect(new Set(answering.map((turn) => turn.text.length)).size).toBeGreaterThan(
    tokens.length / 2,
  );
  expectOnlyGrew(log);
  // Every token once, in the script's order.
  expect(log.at(-1)?.text.split(" ").filter(Boolean)).toEqual(tokens.map((token) => token.trim()));
});

test("stopping: the answer is cancelled midway and keeps what was written", async ({ page }) => {
  const student = await newStudent();
  const requests = recordApi(page);
  await openDriver(page, student);
  const threadId = await page.evaluate(() => window.eulenEngine!.createThread());
  const nonce = randomUUID();

  const key = await page.evaluate((text) => window.eulenEngine!.send(text), `Stop ${nonce}`);
  await waitForTokens(page, key, 5);
  await page.evaluate((turn) => window.eulenEngine!.stop(turn), key);
  const stopped = await waitForPhase(page, key, "stopped");

  // The stop went to the answer's own cancel route, once.
  const cancels = requests.filter(
    (request) => request.method === "POST" && request.path.endsWith("/cancel"),
  );
  expect(cancels.map((request) => request.path)).toEqual([
    `/v1/generations/${stopped.generationId}/cancel`,
  ]);
  expect(stopped.stoppedBy).toBe(student.accountId);
  expect(stopped.messageId).not.toBeNull();
  // Part of the answer, from its start.
  expect(stopped.text.length).toBeGreaterThan(0);
  expect(stopped.text.length).toBeLessThan(answer.length);
  expect(answer.startsWith(stopped.text)).toBe(true);
  expectOnlyGrew(await turnLog(page, key));

  // The stored answer keeps what was written before the stop, and who stopped it.
  const stored = await storedThread(student, threadId);
  const message = stored.messages.find((each) => each.id === stopped.messageId);
  expect(message?.role).toBe("assistant");
  expect(message?.content).toBe(stopped.text);
  expect(message?.stopped_by_user_id).toBe(student.accountId);
  // The provider's stream was closed before its end. The scripted provider learns of the close at its
  // next token, up to one token's delay after the backend has said `stopped`.
  await expect
    .poll(async () => (await answerCalls(nonce)).map((call) => call.outcome))
    .toEqual([expect.stringMatching(/^closed by the backend after \d+ of \d+ tokens$/)]);
});

test("resuming: a dropped connection continues the same answer, with nothing repeated or lost", async ({
  page,
}) => {
  const student = await newStudent();
  const requests = recordApi(page);
  await openDriver(page, student);
  const threadId = await page.evaluate(() => window.eulenEngine!.createThread());
  const nonce = randomUUID();

  const key = await page.evaluate((text) => window.eulenEngine!.send(text), `Resume ${nonce}`);
  await waitForTokens(page, key, 5);
  // The network goes for 1.5 s, while the backend keeps writing the answer.
  const before = requests.length;
  expect(await dropConnection(1_500)).toBeGreaterThanOrEqual(1);
  const done = await waitForPhase(page, key, "done");
  // The engine saw the drop, and reconnected.
  expect((await turnLog(page, key)).some((turn) => turn.connection === "reconnecting")).toBe(true);

  // Submitted once; followed again at the answer's own stream, after the last event seen.
  const submissions = requests.filter(
    (request) => request.method === "POST" && request.path === messagesPath(threadId),
  );
  expect(submissions).toHaveLength(1);
  const resumed = requests
    .slice(before)
    .filter(
      (request) =>
        request.method === "GET" && request.path === `/v1/generations/${done.generationId}/stream`,
    );
  expect(resumed.length).toBeGreaterThanOrEqual(1);
  for (const request of resumed) expect(request.headers["last-event-id"]).toMatch(/^\d+-\d+$/);
  // Never followed twice: the thread's activity can name the turn before its own stream does, and no
  // request for the answer's stream ever replays it from its start (`conversation.tsx`, PR #54).
  const fromStart = requests.filter(
    (request) =>
      request.method === "GET" &&
      request.path === `/v1/generations/${done.generationId}/stream` &&
      request.headers["last-event-id"] === undefined,
  );
  expect(fromStart).toHaveLength(0);

  // The whole answer, each word once, in order, and as stored.
  expect(done.text).toBe(answer);
  expectOnlyGrew(await turnLog(page, key));
  const stored = await storedThread(student, threadId);
  expect(stored.messages.find((each) => each.id === done.messageId)?.content).toBe(answer);
  // One answer was generated: the drop did not start a second.
  expect((await answerCalls(nonce)).map((call) => call.outcome)).toEqual(["complete"]);
});

test("a queued submission re-sent after a drop is the same submission", async ({ page }) => {
  const student = await newStudent();
  // Idle's free session is one turn; a second needs a paid plan.
  onPlan(student, "plus");
  const requests = recordApi(page);
  await openDriver(page, student);
  const threadId = await page.evaluate(() => window.eulenEngine!.createThread());
  const first = `First ${randomUUID()}`;
  const second = `Second ${randomUUID()}`;

  const running = await page.evaluate((text) => window.eulenEngine!.send(text), first);
  await waitForTokens(page, running, 2);
  // The second waits behind the first, which takes seconds more.
  const queued = await page.evaluate((text) => window.eulenEngine!.send(text), second);
  const waiting = await waitForPhase(page, queued, "waiting");
  expect(waiting.position).toBe(1);
  expect(waiting.generationId).toBeNull();
  expect([waiting.questionId, waiting.messageId]).toEqual([null, null]);

  expect(await dropConnection(1_000)).toBeGreaterThanOrEqual(2);
  const [firstDone, secondDone] = await Promise.all([
    waitForPhase(page, running, "done"),
    waitForPhase(page, queued, "done"),
  ]);

  expect((await turnLog(page, queued)).some((turn) => turn.connection === "reconnecting")).toBe(
    true,
  );
  // The queued submission had no answer to follow yet, so it was sent again, with its own key.
  const secondSubmissions = requests.filter(
    (request) =>
      request.method === "POST" &&
      request.path === messagesPath(threadId) &&
      request.headers["idempotency-key"] === queued,
  );
  expect(secondSubmissions.length).toBeGreaterThanOrEqual(2);
  // ...and the backend took it as the same submission: one request, one message, one answer.
  expect(secondDone.requestId).toBe(waiting.requestId);
  expect(firstDone.text).toBe(answer);
  expect(secondDone.text).toBe(answer);
  const stored = await storedThread(student, threadId);
  expect(stored.messages.map((message) => [message.role, message.content])).toEqual([
    ["user", first],
    ["assistant", answer],
    ["user", second],
    ["assistant", answer],
  ]);
  // Each turn knew its own messages, the waiting one from when it started.
  expect(stored.messages.map((message) => message.id)).toEqual([
    firstDone.questionId,
    firstDone.messageId,
    secondDone.questionId,
    secondDone.messageId,
  ]);
  expect((await answerCalls(second.slice("Second ".length))).map((call) => call.outcome)).toEqual([
    "complete",
  ]);
});
