/// <reference lib="dom" />
import { spawn, spawnSync } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, type Page, type Request } from "@playwright/test";
import { z } from "../../src/lib/api/zod";
import { signInWithPassword } from "../password-sign-in";

/**
 * The real-backend stack these tests run against (`e2e/backend-stack/compose.yaml`): eulen-backend's
 * API on 8000, the GoTrue release it deploys on 9999, and the scripted model provider on 8090, whose
 * answer and call record the tests read. Everything but the provider is real. The page reaches the
 * API through `LINK` (`api-link.mjs`), which a test can cut.
 */
export const API = "http://127.0.0.1:8000";
export const LINK = "http://127.0.0.1:8001";
export const AUTH = "http://localhost:9999";
export const PROVIDER = "http://localhost:8090";

const secret = /^GOTRUE_JWT_SECRET=(.+)$/m.exec(
  readFileSync(new URL("../auth-server/.env.generated", import.meta.url), "utf8"),
)?.[1];

function base64url(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

/** A short-lived token for GoTrue's admin API, signed with the stack's generated secret. */
function adminToken(): string {
  if (secret === undefined) throw new Error("Start the stack with `node e2e/backend-stack/up.mjs`");
  const now = Math.floor(Date.now() / 1000);
  const body = `${base64url({ alg: "HS256", typ: "JWT" })}.${base64url({ role: "service_role", iat: now, exp: now + 300 })}`;
  return `${body}.${createHmac("sha256", secret).update(body).digest("base64url")}`;
}

const sessionSchema = z.object({
  access_token: z.string(),
  refresh_token: z.string(),
  expires_at: z.number(),
});

export interface Session {
  /** The session exactly as GoTrue issued it, which the sign-in library stores as it is. */
  raw: unknown;
  accessToken: string;
  /** The account's id in eulen-backend (`GET /v1/me`), which its records name the student by. */
  accountId: string;
  /** The address the account signs in with. */
  email: string;
}

/**
 * A new student with a confirmed email, signed in with a password at the real sign-in server. The
 * captcha uses Cloudflare's always-passing test secret, so any token passes. Setup is done for them, as
 * a second-year student (`setUp`), so the app opens on the workspace; `newAccount` leaves it to be done.
 */
export async function newStudent(): Promise<Session> {
  const session = await newAccount();
  await setUp(session, { ...(await studies()), role: "student", academic_year: 2 });
  return session;
}

/** A new account that has accepted the texts (55-consent.md) and not been through setup (47-setup.md). */
export async function newAccount(): Promise<Session> {
  const session = await unconsentedAccount();
  const headers = {
    Authorization: `Bearer ${session.accessToken}`,
    "Content-Type": "application/json",
  };
  const me = await fetch(`${API}/v1/me`, { headers });
  const { consent } = z
    .object({ consent: z.object({ version: z.string() }) })
    .parse(await me.json());
  const accepted = await fetch(`${API}/v1/me/consent`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      version: consent.version,
      language: "en",
      terms: true,
      privacy_policy: true,
      processing_abroad: true,
      adult: true,
    }),
  });
  expect(accepted.status, await accepted.clone().text()).toBe(200);
  return session;
}

/** A new account with a confirmed email, as sign-up leaves it: nothing accepted, nothing set up. */
export async function unconsentedAccount(): Promise<Session> {
  const email = `student-${randomUUID()}@eulen.test`;
  const password = `pw-${randomUUID()}`;
  const created = await fetch(`${AUTH}/admin/users`, {
    method: "POST",
    headers: { Authorization: `Bearer ${adminToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, email_confirm: true }),
  });
  expect(created.status, await created.clone().text()).toBe(200);
  const signedIn = await signInWithPassword(AUTH, email, password);
  expect(signedIn.status, await signedIn.clone().text()).toBe(200);
  const raw: unknown = await signedIn.json();
  const { access_token: accessToken } = sessionSchema.parse(raw);
  // The first request provisions the account in eulen-backend.
  const me = await fetch(`${API}/v1/me`, { headers: { Authorization: `Bearer ${accessToken}` } });
  expect(me.status, await me.clone().text()).toBe(200);
  const { id: accountId } = z.object({ id: z.uuid() }).parse(await me.json());
  return { raw, accessToken, accountId, email };
}

const listed = z.array(z.object({ id: z.uuid(), name_en: z.string(), name_ar: z.string() }));

async function catalogue(path: string, accessToken: string) {
  const response = await fetch(`${API}/v1/catalogue/${path}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  expect(response.status, await response.clone().text()).toBe(200);
  return listed.parse(await response.json());
}

type Studies = Awaited<ReturnType<typeof readStudies>>;
let read: Promise<Studies> | undefined;

/**
 * From the catalogue the stack loads, whichever it lists first: a university and two of its majors, and
 * another university with a major, for a student who moves.
 */
async function readStudies() {
  const { accessToken } = await newAccount();
  const [university, moved] = await catalogue("universities?country=JO", accessToken);
  if (university === undefined || moved === undefined) {
    throw new Error("The catalogue is not loaded: `backend-migrate` loads it.");
  }
  const majorsOf = (id: string) => catalogue(`universities/${id}/majors`, accessToken);
  const [major, other] = await majorsOf(university.id);
  const [movedTo] = await majorsOf(moved.id);
  if (major === undefined || other === undefined || movedTo === undefined) {
    throw new Error("The catalogue's first two universities list too few majors for these tests.");
  }
  return { university, major, other, elsewhere: { university: moved, major: movedTo } };
}

/** What `newStudent` studies, and what they could change to; read once for each worker. */
export async function studied(): Promise<Studies> {
  read ??= readStudies();
  return read;
}

async function studies() {
  const { university, major } = await studied();
  return { university_id: university.id, major_id: major.id };
}

/** Saves a whole profile through the API, as setup's last step does. */
export async function setUp(session: Session, profile: Record<string, unknown>): Promise<void> {
  const response = await fetch(`${API}/v1/me/profile`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
      "Content-Type": "application/json",
      "Idempotency-Key": randomUUID(),
    },
    body: JSON.stringify({ country: "JO", ...profile }),
  });
  expect(response.status, await response.clone().text()).toBe(200);
}

/**
 * Puts the student on a paid plan through eulen-backend's own subscription transition
 * (`e2e/backend-stack/plan.py`). Idle's free session is one chat turn; a test of a second needs this.
 */
export function onPlan(session: Session, tier: "plus" | "pro" | "max"): void {
  const compose = fileURLToPath(new URL("../backend-stack/compose.yaml", import.meta.url));
  const script = readFileSync(new URL("../backend-stack/plan.py", import.meta.url));
  const result = spawnSync(
    "docker",
    ["compose", "-f", compose, "exec", "-T", "backend-api", "python", "-", session.accountId, tier],
    { input: script, encoding: "utf8" },
  );
  expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
}

/**
 * Runs one of `e2e/backend-stack`'s scripts inside the backend's container with `args`, and resolves
 * with the last line it printed. Run without blocking the test's event loop, unlike `spawnSync`: a
 * connection `fetch` keeps open to the API would otherwise be closed by the server meanwhile,
 * unnoticed, and fail when next used.
 */
async function inBackend(script: string, args: readonly string[]): Promise<string> {
  const compose = fileURLToPath(new URL("../backend-stack/compose.yaml", import.meta.url));
  const source = readFileSync(new URL(`../backend-stack/${script}`, import.meta.url));
  const child = spawn(
    "docker",
    ["compose", "-f", compose, "exec", "-T", "backend-api", "python", "-", ...args],
    { stdio: ["pipe", "pipe", "pipe"] },
  );
  let stdout = "";
  let stderr = "";
  child.stdout.setEncoding("utf8").on("data", (chunk: string) => (stdout += chunk));
  child.stderr.setEncoding("utf8").on("data", (chunk: string) => (stderr += chunk));
  child.stdin.end(source);
  const status = await new Promise<number | null>((resolve, reject) => {
    child.on("error", reject);
    child.on("close", resolve);
  });
  expect(status, `${stdout}\n${stderr}`).toBe(0);
  return stdout.trim().split("\n").at(-1) ?? "";
}

/**
 * Gives the student a ready PDF in their Library and an answer citing a sentence of it on page 3
 * (`e2e/backend-stack/read.py`): the stack reads no PDF itself (its ingestion has no parser), so the seed
 * stands in for the parser only and writes the rest through eulen-backend's own code. The file is copied
 * into the container first, since the script arrives on standard input.
 */
export async function readablePdf(
  session: Session,
  file: string,
  title: string,
  quote: string,
): Promise<{ item_id: string; thread_id: string; message_id: string; citation_id: string }> {
  const compose = fileURLToPath(new URL("../backend-stack/compose.yaml", import.meta.url));
  const inside = `/tmp/${randomUUID()}.pdf`;
  const copied = spawnSync(
    "docker",
    ["compose", "-f", compose, "cp", file, `backend-api:${inside}`],
    {
      encoding: "utf8",
    },
  );
  expect(copied.status, [copied.stdout, copied.stderr].join(" ")).toBe(0);
  const line = await inBackend("read.py", [
    session.accountId,
    inside,
    title,
    "3",
    quote,
    JSON.stringify({ top: 0.12, left: 0.1, width: 0.8, height: 0.1 }),
  ]);
  return z
    .object({ item_id: z.uuid(), thread_id: z.uuid(), message_id: z.uuid(), citation_id: z.uuid() })
    .parse(JSON.parse(line));
}

/**
 * `onPlan`, without blocking the test's event loop (as `inBackend` explains): for a test that goes on
 * to call the API from Node, whose kept-alive connection the server would otherwise close unnoticed
 * while `onPlan`'s `spawnSync` holds the loop ("other side closed" on the next `fetch`). `idle` ends
 * the plan, as a cancellation does.
 */
export async function putOnPlan(
  session: Session,
  tier: "idle" | "plus" | "pro" | "max",
): Promise<void> {
  await inBackend("plan.py", [session.accountId, tier]);
}

/**
 * Pauses the student's plan as a failed payment does (`e2e/backend-stack/pause.py`): the plan they hold is
 * kept, and what it gave waits (`capabilities.dormant`). Without blocking the test's event loop, as
 * `putOnPlan` does.
 */
export async function pausePlan(session: Session): Promise<void> {
  await inBackend("pause.py", [session.accountId]);
}

/**
 * Gives the student `count` remembered facts ("Fact number 1" …) through eulen-backend's own writer
 * (`e2e/backend-stack/remember.py`), which holds them to the limit as every fact is held.
 */
export async function remember(session: Session, count: number): Promise<void> {
  await inBackend("remember.py", [session.accountId, String(count)]);
}

/** The notification kinds eulen-backend raises (`eulen/services/models.py`, `NotificationCategory`). */
export type NotificationCategory =
  | "streak_milestone"
  | "study_reminder"
  | "agent_task_result"
  | "council_ready"
  | "weekly_recap"
  | "usage_window"
  | "billing";

/** A payload each kind's own sender would write, used where a test does not give one. */
const DEFAULT_PAYLOADS: Record<NotificationCategory, () => Record<string, unknown>> = {
  streak_milestone: () => ({ days: 7 }),
  study_reminder: () => ({ cards_due: 3 }),
  usage_window: () => ({ pool: "general", window: "5h", reset: false, windows: ["5h"] }),
  billing: () => ({ seat_ends_on: "2027-01-31", institution: "Cairo University", charge: false }),
  council_ready: () => ({ council_session_id: randomUUID() }),
  weekly_recap: () => ({ recap_id: randomUUID(), week_start: "2026-12-07" }),
  agent_task_result: () => ({
    task_id: randomUUID(),
    task: "Watch for new papers",
    result_ref: null,
    degraded: false,
  }),
};

/**
 * Raises one notification for the student through eulen-backend's own deliverer
 * (`e2e/backend-stack/notify.py`): their notification settings decide, as for every real one, whether
 * it is kept for the feed and streamed on `/v1/events`. Resolves with its id, or `null` where their settings
 * switched the kind off on every channel.
 */
export async function notify(
  session: Session,
  category: NotificationCategory,
  payload: Record<string, unknown> = DEFAULT_PAYLOADS[category](),
): Promise<string | null> {
  const printed = await inBackend("notify.py", [
    session.accountId,
    category,
    JSON.stringify(payload),
  ]);
  return z.uuid().nullable().parse(JSON.parse(printed));
}

/**
 * Cuts the page's connection to the API mid-stream, as a lost network does, and keeps it down for
 * `ms` before it comes back. Resolves with how many open connections were cut.
 */
export async function dropConnection(ms: number): Promise<number> {
  const response = await fetch(`${LINK}/__e2e/drop?ms=${ms}`, { method: "POST" });
  return z.object({ cut: z.number() }).parse(await response.json()).cut;
}

/**
 * `fetch` from the tests, sent once more when the connection it was given had been closed under it: a
 * test idle past the server's keep-alive (a payment page, a long wait) gets a pooled socket the server
 * already closed, and Node fails it with "other side closed" before any answer. Only a request that may
 * be repeated is: a read, a `PUT`, `PATCH` or `DELETE`, or a write carrying an `Idempotency-Key`.
 */
export async function repeatableFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const method = (init.method ?? "GET").toUpperCase();
  const keyed = new Headers(init.headers).has("Idempotency-Key");
  const repeatable = ["GET", "HEAD", "PUT", "PATCH", "DELETE"].includes(method) || keyed;
  try {
    return await fetch(url, init);
  } catch (error) {
    if (!repeatable || !(error instanceof TypeError)) throw error;
    return fetch(url, init);
  }
}

/** Reads the API as `session`'s student, outside the page. */
export async function apiGet(session: Session, path: string): Promise<unknown> {
  const response = await repeatableFetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${session.accessToken}` },
  });
  expect(response.status, await response.clone().text()).toBe(200);
  return response.json();
}

const threadDetailSchema = z.object({
  messages: z.array(
    z.object({
      id: z.uuid(),
      role: z.string(),
      content: z.string(),
      stopped_by_user_id: z.uuid().nullable().optional(),
    }),
  ),
  turns: z.object({ running: z.unknown().nullable(), queue: z.array(z.unknown()) }),
});

/** The thread as the backend stores it now: its active path of messages and its turns. */
export async function storedThread(session: Session, threadId: string) {
  return threadDetailSchema.parse(await apiGet(session, `/v1/threads/${threadId}`));
}

/**
 * Waits until the backend has ended the thread's turn. An answer's last word is on screen a moment
 * before its turn ends and its charge is taken, and a message sent in that moment waits behind the
 * turn instead of meeting the limit the charge reaches.
 */
export async function turnEnded(session: Session, threadId: string): Promise<void> {
  await expect
    .poll(async () => (await storedThread(session, threadId)).turns.running, { timeout: 30_000 })
    .toBeNull();
}

const scriptSchema = z.object({
  answer: z.string(),
  tokens: z.array(z.string()),
  tokenDelayMs: z.number(),
});

/** The scripted provider's answer, or `null` when the stack runs a real provider instead. */
export async function providerScript(): Promise<z.output<typeof scriptSchema> | null> {
  try {
    return scriptSchema.parse(await (await fetch(`${PROVIDER}/_double/script`)).json());
  } catch {
    return null;
  }
}

const researchSchema = z.object({
  research: z.object({
    angles: z.array(z.string()),
    tasks: z.array(z.object({ angle: z.number(), question: z.string() })),
    queries: z.array(z.string()),
    followUps: z.array(z.string()),
    quotes: z.array(z.string()),
    summaries: z.array(z.string()),
    material: z.array(z.object({ name: z.string(), text: z.string() })),
    report: z.string(),
  }),
});

/**
 * The scripted provider's Deep Research run (`provider/server.mjs` `RESEARCH`): its sub-questions, each
 * task's search and follow-up, the summary each note shows over material the student gave, that
 * material, and the report. `null` when the stack runs a real provider instead. A run whose question
 * holds a match `holdAnswers` holds stops after its first round's searches, until released.
 */
export async function researchScript(): Promise<
  z.output<typeof researchSchema>["research"] | null
> {
  try {
    return researchSchema.parse(await (await fetch(`${PROVIDER}/_double/script`)).json()).research;
  } catch {
    return null;
  }
}

const callsSchema = z.object({
  calls: z.array(
    z.object({ purpose: z.string(), stream: z.boolean(), user: z.string(), outcome: z.string() }),
  ),
});

/**
 * Holds every answer to a student message containing `match` after its first tokens, until the
 * returned release is called (`provider/server.mjs`, `POST /_double/hold`): so a test acts while the
 * answer runs, however slow the browser, rather than racing the answer's length.
 */
export async function holdAnswers(match: string): Promise<() => Promise<void>> {
  const control = async (path: string) => {
    const response = await fetch(`${PROVIDER}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ match }),
    });
    if (!response.ok) throw new Error(`${path} answered ${response.status}`);
  };
  await control("/_double/hold");
  return () => control("/_double/release");
}

/**
 * Has the scripted provider's router judge every turn whose message contains `match` as `decision`
 * says (`provider/server.mjs`, `POST /_double/route`): worth deeper research.
 */
export async function routeTurns(
  match: string,
  decision: { deep_research_score?: number },
): Promise<void> {
  const response = await fetch(`${PROVIDER}/_double/route`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ match, decision }),
  });
  if (!response.ok) throw new Error(`/_double/route answered ${response.status}`);
}

/** The answers the backend asked the provider to stream for a student message containing `nonce`. */
export async function answerCalls(nonce: string) {
  const { calls } = callsSchema.parse(await (await fetch(`${PROVIDER}/_double/calls`)).json());
  return calls.filter(
    (call) => call.stream && call.purpose === "chat" && call.user.includes(nonce),
  );
}

/** A turn as the driver page reports it (`src/preview/EngineDriverPage.tsx` `DrivenTurn`). */
export interface DrivenTurn {
  key: string;
  phase: string;
  connection: string;
  requestId: string | null;
  generationId: string | null;
  position: number | null;
  text: string;
  questionId: string | null;
  messageId: string | null;
  stoppedBy: string | null;
  failure: { code: string | null; message: string | null } | null;
}

export interface EngineState {
  threadId: string | null;
  messages: { id: string; role: string; content: string; stopped_by_user_id: string | null }[];
  turns: DrivenTurn[];
  log: DrivenTurn[];
}

declare global {
  interface Window {
    eulenEngine?: {
      createThread(): Promise<string>;
      send(content: string): string;
      stop(key: string): Promise<void>;
    };
    eulenEngineState?: EngineState;
  }
}

/** One request the page made to the API, as it left the browser. */
export interface ApiRequest {
  method: string;
  path: string;
  headers: Record<string, string>;
}

/**
 * Records every request the page sends to the API (preflights aside), without its Authorization:
 * a token never reaches a test's output or its report, even a throwaway account's.
 */
export function recordApi(page: Page): ApiRequest[] {
  const requests: ApiRequest[] = [];
  page.on("request", (request: Request) => {
    const url = new URL(request.url());
    if (url.origin !== LINK || request.method() === "OPTIONS") return;
    const { authorization: _token, ...headers } = request.headers();
    requests.push({ method: request.method(), path: url.pathname, headers });
  });
  return requests;
}

/** Opens the driver page signed in as `session`, and waits for the engine. */
export async function openDriver(page: Page, session: Session): Promise<void> {
  await page.addInitScript((raw) => {
    window.localStorage.setItem("eulen.auth", JSON.stringify(raw));
  }, session.raw);
  await page.goto("/preview/engine");
  await page.waitForFunction(() => window.eulenEngine !== undefined);
}

/** The engine's state now. */
export async function engineState(page: Page): Promise<EngineState> {
  const state = await page.evaluate(() => window.eulenEngineState ?? null);
  if (state === null) throw new Error("The driver has no thread open");
  return state;
}

/** Every state `key`'s turn has reported, in order. */
export async function turnLog(page: Page, key: string): Promise<DrivenTurn[]> {
  return (await engineState(page)).log.filter((turn) => turn.key === key);
}

/** The latest state `key`'s turn reported. */
export async function latest(page: Page, key: string): Promise<DrivenTurn | undefined> {
  return (await turnLog(page, key)).at(-1);
}

/** Waits until `key`'s turn reports `phase`, and returns that state. */
export async function waitForPhase(page: Page, key: string, phase: string): Promise<DrivenTurn> {
  await expect.poll(async () => (await latest(page, key))?.phase, { timeout: 60_000 }).toBe(phase);
  const turn = await latest(page, key);
  if (turn === undefined) throw new Error("unreachable");
  return turn;
}

/** Waits until `key`'s answer holds at least `count` of the script's tokens. */
export async function waitForTokens(page: Page, key: string, count: number): Promise<void> {
  await expect
    .poll(async () => (await latest(page, key))?.text.split(" ").filter(Boolean).length ?? 0, {
      timeout: 30_000,
    })
    .toBeGreaterThanOrEqual(count);
}

/** Asserts each state's text extends the one before it: the answer only ever grew, never repeated. */
export function expectOnlyGrew(log: DrivenTurn[]): void {
  for (let index = 1; index < log.length; index += 1) {
    const before = log[index - 1]?.text ?? "";
    const after = log[index]?.text ?? "";
    expect(after.startsWith(before), `state ${index} does not extend state ${index - 1}`).toBe(
      true,
    );
  }
}

/**
 * Moves the student's study history `days` back, as if their turns so far had happened that many days
 * ago (`e2e/backend-stack/backdate.py`): the next real turn is today's, and the streak, the weeks and
 * the recap are still the backend's own reading of it.
 */
export async function backdate(session: Session, days: number): Promise<void> {
  await inBackend("backdate.py", [session.accountId, String(days)]);
}

/**
 * Has the backend's own weekly sweep make the student's recap for last week now, narrowed to them
 * (`e2e/backend-stack/recap.py`). Resolves with the week it scheduled; the recap is stored once the
 * scheduled-jobs worker has run it, so read until it is there.
 */
export async function scheduleRecap(session: Session): Promise<string> {
  return inBackend("recap.py", [session.accountId]);
}

const exportsSchema = z.array(
  z.object({ admin_user_id: z.string().nullable(), row_count: z.number(), at: z.string() }),
);

/**
 * The backend's record of an institution's student-list exports, oldest first
 * (`e2e/backend-stack/exports.py`): which admin, when, and how many rows each carried.
 */
export async function storedExports(institutionId: string) {
  return exportsSchema.parse(JSON.parse(await inBackend("exports.py", [institutionId])));
}

/**
 * Moves the student's flashcard schedules `hours` back, as if that much time had passed since every
 * review (`e2e/backend-stack/elapse.py`): which cards are then due is still the backend's own answer.
 */
export async function elapse(session: Session, hours: number): Promise<void> {
  await inBackend("elapse.py", [session.accountId, String(hours)]);
}
