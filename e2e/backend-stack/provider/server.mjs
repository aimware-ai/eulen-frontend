/**
 * The model provider, scripted: the one test double in the real-backend stack (`../compose.yaml`).
 * Everything else the tests reach — eulen-backend's API and worker, Postgres, Redis, GoTrue — is
 * real; this stands at the external boundary, where eulen-backend calls its inference provider.
 *
 * It speaks the OpenAI-compatible HTTP shape `eulen-backend` `eulen/inference/client.py` sends through
 * the `openai` SDK (`InferenceClient`), and nothing more:
 *
 * - `GET /v1/models`: the catalogue readiness reads (`InferenceClient.probe`): the configured model,
 *   with `effort.supported_levels` (`_declared_levels`).
 * - `POST /v1/chat/completions` with `stream: true` (`InferenceClient.stream`, the student's answer,
 *   purpose `chat`): one chunk per token of `ANSWER` (`choices[0].delta.content`), `TOKEN_DELAY_MS`
 *   apart, then a chunk with `finish_reason: "stop"`, then — because `stream_options.include_usage` is
 *   always on — a chunk with no choices and the `usage` block the backend meters from (`usage_from`:
 *   `prompt_tokens`, `completion_tokens`, `prompt_tokens_details.cached_tokens`,
 *   `completion_tokens_details.reasoning_tokens`), then `data: [DONE]`.
 * - `POST /v1/chat/completions` with `stream: false` and a `json_schema` `response_format`
 *   (`InferenceClient.complete` under `structured.py`): answered by the call's `X-Eulen-Purpose`
 *   header. `router` gets a `RoutingDecision` (`eulen/knowledge/routing.py`) that needs no retrieval;
 *   `agent_task` asked for a structure gets a `GeneratedSet` (`eulen/workspace/card_generation.py`), or,
 *   for a Writer suggestion, the document or part it changes (`draftFor`, below),
 *   flashcards or a quiz; `skill_selection`, Council's stages and `agent_task` asked for text get the
 *   answers in `SCRIPTED`. A purpose with no script is refused with a `400` naming it, and logged: a
 *   call the backend starts making is a contract change to script here, never something answered by
 *   guess. A held match holds Council's stages and a task's work too.
 *
 * Every request needs `Authorization: Bearer <PROVIDER_API_KEY>`, as the real provider's does.
 * `GET /_double/script` returns the answer and its tokens, and `GET /_double/calls` every call
 * received (purpose, whether streamed, the last user message, and how a stream ended), so the tests
 * can assert what the backend asked for and how often. `POST /_double/hold` `{ match }` holds every
 * answer whose last user message contains `match` after its first `HELD_AFTER` tokens, until
 * `POST /_double/release` `{ match }`: so a test can act while an answer is still running, however
 * slow the browser, instead of racing its length. `POST /_double/route` `{ match, decision }` answers
 * every `router` call whose messages contain `match` with `decision` merged over the
 * default routing (only `is_course_specific` and `deep_research_score` may be set), so a test can
 * have a turn judged about a course, or worth deeper research, as a real router would judge one.
 * Nothing here persists.
 *
 * Usage: node server.mjs   (PORT, PROVIDER_API_KEY, PROVIDER_MODEL, TOKEN_DELAY_MS from the environment)
 */
import { createServer } from "node:http";

const PORT = Number(process.env["PORT"] ?? "8090");
const API_KEY = process.env["PROVIDER_API_KEY"];
const MODEL = process.env["PROVIDER_MODEL"] ?? "deepseek-flash";
const TOKEN_DELAY_MS = Number(process.env["TOKEN_DELAY_MS"] ?? "150");
const TOKEN_COUNT = Number(process.env["TOKEN_COUNT"] ?? "60");
/** How many tokens a held answer streams before it waits for its release. */
const HELD_AFTER = 2;

if (API_KEY === undefined || API_KEY === "") {
  process.stderr.write("PROVIDER_API_KEY is required (e2e/backend-stack/up.mjs generates one).\n");
  process.exit(1);
}
if (!Number.isInteger(TOKEN_COUNT) || TOKEN_COUNT < 1 || !(TOKEN_DELAY_MS >= 0)) {
  process.stderr.write(
    "TOKEN_COUNT must be a positive integer and TOKEN_DELAY_MS a non-negative number.\n",
  );
  process.exit(1);
}

/**
 * The answer, one token per chunk: numbered, so a test can tell a token that arrived twice, out of
 * order or not at all from one that arrived once, in place.
 */
const TOKENS = Array.from(
  { length: TOKEN_COUNT },
  (_, index) => `w${String(index + 1).padStart(3, "0")} `,
);
const ANSWER = TOKENS.join("");

/** `RoutingDecision`, every field stated: a greeting-like turn that needs nothing retrieved. */
const ROUTING = {
  needs_retrieval: false,
  sources: [],
  scope_hint: null,
  is_course_specific: false,
  deep_research_score: 0,
  detected_language: "en",
  retrieval_terms: [],
  retrieval_phrases: [],
  skills: [],
};

/**
 * The answers to calls that are not the student's streamed answer, by purpose. A structured call's is
 * an object, sent as its JSON; a plain one's is text, sent as it is:
 * - `skill_selection` (`eulen/services/skills.py` `SkillSelection`): no skill picked, so work a test
 *   starts follows only the skills it chose;
 * - Council's three stages (`eulen/agent/council.py`): each take, review and the synthesis, named by
 *   stage so a test can find each where the app shows it;
 * - `agent_task` asked for text (`eulen/agent/tasks.py`): a preparation's material, or a changed page's
 *   digest. Asked for a structure, `agent_task` is a set of cards (`cardsFor`, below). The weekly
 *   recap's phrasing is an `agent_task` call too (`eulen/retention/recap.py`): it gets `recapFor`.
 */
/** The purposes a test's hold applies to when they are not streamed: Council's stages and a task's work. */
const HOLDABLE = new Set(["council_take", "council_review", "council_synthesis", "agent_task"]);

const SCRIPTED = {
  router: ROUTING,
  skill_selection: { skills: [] },
  council_take: "Council take: one way to see it.",
  council_review: "Council review: what the other takes missed.",
  council_synthesis: "Council answer: the takes, weighed and combined.",
  agent_task: "Task material: three practice questions and what to cover next.",
};

/**
 * The weekly recap's phrasing (`eulen/retention/recap.py` `request_messages`): one paragraph from the
 * facts the backend measured, in the language its instruction asks for. Only the days studied are
 * echoed, so a test can check the paragraph against the facts the Dashboard shows beside it.
 */
const RECAP_EN = "summarising this student's week";
const RECAP_AR = "تلخّص أسبوع هذا الطالب";

function isRecap(text) {
  return text.includes(RECAP_EN) || text.includes(RECAP_AR);
}

function recapFor(text) {
  const days = /Days studied: (\d+) of 7/.exec(text)?.[1] ?? "0";
  return text.includes(RECAP_AR)
    ? `ملخّص مكتوب للاختبار: درست ${days} أيام من ٧ هذا الأسبوع.`
    : `Scripted recap: you studied on ${days} of 7 days this week.`;
}

/**
 * `GeneratedSet` (`eulen/workspace/card_generation.py`), for a set made from the student's material
 * (purpose `agent_task`, the one that call is made under): flashcards, or, when the request asks for
 * quiz cards, one multiple-choice and one short-answer card. Fixed words, so a test can answer them.
 */
const FLASHCARD_SET = {
  title: "Photosynthesis",
  cards: [
    {
      kind: "flashcard",
      prompt: "What does photosynthesis turn light into?",
      answer: "Chemical energy",
    },
    {
      kind: "flashcard",
      prompt: "Where in the cell does photosynthesis happen?",
      answer: "The chloroplast",
    },
  ],
};
const QUIZ_SET = {
  title: "Photosynthesis quiz",
  cards: [
    {
      kind: "multiple_choice",
      prompt: "Which organelle carries out photosynthesis?",
      answer: "Chloroplast",
      choices: ["Mitochondrion", "Chloroplast", "Ribosome"],
    },
    { kind: "short_answer", prompt: "What gas does photosynthesis release?", answer: "Oxygen" },
  ],
};

function cardsFor(text) {
  return text.includes("quiz cards") ? QUIZ_SET : FLASHCARD_SET;
}

/** The words a Writer suggestion puts in place of a paragraph, and the paragraph it adds at the end. */
const DRAFT_REWRITE = "Eulen's clearer version of this part.";
const DRAFT_ADDED = "A short conclusion, drafted by Eulen.";
/** A deck's: the title it gives the slide it rewrites, and the slide it adds at the end. */
const DRAFT_SLIDE_TITLE = "Eulen's clearer title";
const DRAFT_SLIDE_BULLET = "One point, put more plainly.";
const DRAFT_SLIDE_ADDED = "Summary, drafted by Eulen";
/** A spreadsheet's: the text it writes in the first cell it rewrites. */
const DRAFT_CELL = "Eulen's label";

/** The JSON the backend sent in a fence: the document, or the part being changed. */
function fencedJson(text) {
  const fenced = /```json\n([\s\S]*?)\n```/.exec(text);
  return fenced === null ? null : JSON.parse(fenced[1]);
}

/**
 * A Writer suggestion (`eulen/workspace/drafting.py`, purpose `agent_task` asked for a structure), by the
 * kind the prompt names. Fixed words, so a test can find them, and two changes where a test needs to
 * accept one and reject the other:
 * - a `doc`: one part rewritten (`BlockRegion`); or the document with its first paragraph rewritten and
 *   a paragraph added at the end (`DocContent`);
 * - `slides`: one slide rewritten (`SlideRegion`); or the deck with its first slide rewritten and a
 *   slide added at the end;
 * - a `sheet`: the range's first cell rewritten, and its second (if any) set to `2.0`; or the first tab
 *   with `A1` rewritten and a `2.0` added under its last row. `2.0` is written as the JSON text `2.0`, as
 *   a model writes a whole number: the browser reads it back as `2`, and the backend must still find it
 *   in the suggestion when the student accepts only part of it (eulen-backend `_canonical`).
 */
function draftFor(text) {
  const kind = /Writer (doc|sheet|slides) document/.exec(text)?.[1] ?? "doc";
  const targeted = text.includes("has asked for a change to one part of it");
  if (kind === "slides") {
    const rewritten = { title: DRAFT_SLIDE_TITLE, bullets: [DRAFT_SLIDE_BULLET] };
    if (targeted) return { slides: [rewritten] };
    const current = fencedJson(text) ?? { slides: [] };
    const slides = Array.isArray(current.slides) ? [...current.slides] : [];
    slides[0] = { ...slides[0], ...rewritten };
    slides.push({ title: DRAFT_SLIDE_ADDED, bullets: [DRAFT_REWRITE] });
    return { slides };
  }
  if (kind === "sheet") {
    if (targeted) {
      const range = /"range":\s*"([^"]+)"/.exec(text)?.[1] ?? "A1";
      const [first = "A1", last] = range.split(":");
      const cells = { [first]: { value: DRAFT_CELL } };
      const second = last === undefined ? null : secondCell(first, last);
      const body = JSON.stringify({ cells });
      return second === null ? body : body.replace(/\}\}\}$/, `},"${second}":{"value":2.0}}}`);
    }
    const current = fencedJson(text) ?? { sheets: [{ name: "Sheet 1", cells: {} }] };
    const sheets = current.sheets.map((tab) => ({ ...tab, cells: { ...tab.cells } }));
    const first = sheets[0];
    first.cells["A1"] = { value: DRAFT_CELL };
    const rows = Object.keys(first.cells).map((address) => Number(/\d+$/.exec(address)?.[0] ?? 0));
    const below = `B${Math.max(0, ...rows) + 1}`;
    first.cells[below] = { value: "__WHOLE_FLOAT__" };
    return JSON.stringify({ sheets }).replace('"__WHOLE_FLOAT__"', "2.0");
  }
  if (targeted) {
    return { blocks: [{ type: "paragraph", runs: [{ text: DRAFT_REWRITE }] }] };
  }
  const current = fencedJson(text) ?? { blocks: [] };
  const blocks = Array.isArray(current.blocks) ? [...current.blocks] : [];
  const first = blocks.findIndex((block) => block.type === "paragraph");
  if (first >= 0) blocks[first] = { type: "paragraph", runs: [{ text: DRAFT_REWRITE }] };
  blocks.push({ type: "paragraph", runs: [{ text: DRAFT_ADDED }] });
  return { blocks };
}

/**
 * The second cell of a range, in reading order, inside it: the next column on the first row where the
 * range is wider than one column, else the next row (`A1:A3` → `A2`); for columns A to Y. The backend
 * refuses an answer naming a cell outside the range (`merge_region`).
 */
function secondCell(first, last) {
  const from = /^([A-Y])(\d+)$/.exec(first);
  const to = /^([A-Z])(\d+)$/.exec(last);
  if (from === null || to === null) return null;
  if (to[1] !== from[1]) return `${String.fromCharCode(from[1].charCodeAt(0) + 1)}${from[2]}`;
  if (to[2] !== from[2]) return `${from[1]}${Number(from[2]) + 1}`;
  return null;
}

/** Whether a structured `agent_task` call is a Writer suggestion rather than a set of cards. */
function isDraft(text) {
  return /Writer (doc|sheet|slides) document/.test(text);
}

/** @type {{ at: string, purpose: string, stream: boolean, effort: unknown, user: string, outcome: string }[]} */
const calls = [];
let sequence = 0;

/** Routing a test asked for, by the text that names the turns it applies to. */
const routes = new Map();

/** The routing fields a test may set (`RoutingDecision`), with their types. */
const ROUTABLE = { is_course_specific: "boolean", deep_research_score: "number" };

/**
 * The router's answer for a call whose messages hold `text`: the router is sent the student's message
 * among its instructions, not as its last user message, so every message's text is searched.
 */
function routingFor(text) {
  for (const [match, decision] of routes)
    if (text.includes(match)) return { ...ROUTING, ...decision };
  return ROUTING;
}

/** Every message's text in a request, joined: what a route's `match` is looked for in. */
function allText(messages) {
  return messages
    .map((message) =>
      typeof message?.content === "string"
        ? message.content
        : JSON.stringify(message?.content ?? ""),
    )
    .join(" ");
}

/** The held answers, by the text that names them: each a promise its release resolves. */
const holds = new Map();

function hold(match) {
  if (holds.has(match)) return;
  const { promise, resolve } = Promise.withResolvers();
  holds.set(match, { released: promise, release: resolve });
}

function release(match) {
  holds.get(match)?.release();
  holds.delete(match);
}

/** The hold an answer to `user` waits on, if a test holds it. */
function holdFor(user) {
  for (const [match, held] of holds) if (user.includes(match)) return held.released;
  return null;
}

function log(message, fields = {}) {
  process.stdout.write(`${JSON.stringify({ at: new Date().toISOString(), message, ...fields })}\n`);
}

function json(response, status, body) {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(body));
}

/** The provider's error envelope, which the `openai` SDK reads. */
function refuse(response, status, message) {
  json(response, status, { error: { message, type: "invalid_request_error", code: null } });
}

async function readBody(request) {
  const parts = [];
  for await (const part of request) parts.push(part);
  return Buffer.concat(parts).toString("utf8");
}

/** The text of the last `user` message, which names the test that sent it. */
function lastUser(messages) {
  const user = messages.toReversed().find((message) => message?.role === "user");
  return typeof user?.content === "string" ? user.content : "";
}

/** A rough, stable count: the backend settles against whatever the provider reports. */
function promptTokens(messages) {
  return Math.max(1, Math.ceil(JSON.stringify(messages).length / 4));
}

function usage(prompt, completion) {
  return {
    prompt_tokens: prompt,
    completion_tokens: completion,
    total_tokens: prompt + completion,
    prompt_tokens_details: { cached_tokens: 0 },
    completion_tokens_details: { reasoning_tokens: 0 },
  };
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function stream(request, response, body, call) {
  const id = `chatcmpl-e2e-${++sequence}`;
  const created = Math.floor(Date.now() / 1000);
  const chunk = (choices, extra = {}) =>
    `data: ${JSON.stringify({ id, object: "chat.completion.chunk", created, model: MODEL, choices, ...extra })}\n\n`;
  let open = true;
  request.on("close", () => {
    open = false;
  });
  response.on("close", () => {
    open = false;
  });
  response.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
  response.write(
    chunk([{ index: 0, delta: { role: "assistant", content: "" }, finish_reason: null }]),
  );
  let sent = 0;
  for (const token of TOKENS) {
    const held = sent === HELD_AFTER ? holdFor(call.user) : null;
    if (held !== null) {
      log("stream held", { id, sent });
      await held;
    }
    await sleep(TOKEN_DELAY_MS);
    if (!open) {
      call.outcome = `closed by the backend after ${sent} of ${TOKENS.length} tokens`;
      log("stream closed by the backend", { id, sent });
      return;
    }
    response.write(chunk([{ index: 0, delta: { content: token }, finish_reason: null }]));
    sent += 1;
  }
  response.write(chunk([{ index: 0, delta: {}, finish_reason: "stop" }]));
  response.write(chunk([], { usage: usage(promptTokens(body.messages ?? []), sent) }));
  response.write("data: [DONE]\n\n");
  response.end();
  call.outcome = "complete";
  log("stream complete", { id, sent });
}

async function complete(response, body, purpose, call) {
  // `agent_task` is both a set of cards, asked for with a JSON schema, and a preparation's text.
  const structured = body.response_format?.type === "json_schema";
  const script =
    purpose === "router"
      ? routingFor(allText(body.messages ?? []))
      : purpose === "agent_task" && structured
        ? isDraft(allText(body.messages ?? []))
          ? draftFor(allText(body.messages ?? []))
          : cardsFor(allText(body.messages ?? []))
        : purpose === "agent_task" && isRecap(allText(body.messages ?? []))
          ? recapFor(allText(body.messages ?? []))
          : SCRIPTED[purpose];
  if (script === undefined) {
    call.outcome = "refused: no script for this purpose";
    log("refused a call with no script", { purpose });
    refuse(response, 400, `The scripted provider has no answer for purpose "${purpose}".`);
    return;
  }
  // A test holding work whose request names `match` keeps this answer until it releases it, as a held
  // stream waits: a Council session or a task's run stays running while the test acts on it. Only the
  // calls that are that work: a turn's router call is not held, so a held turn still starts streaming.
  const held = HOLDABLE.has(purpose) ? holdFor(allText(body.messages ?? [])) : null;
  if (held !== null) {
    call.outcome = "held";
    await held;
  }
  const content = typeof script === "string" ? script : JSON.stringify(script);
  json(response, 200, {
    id: `chatcmpl-e2e-${++sequence}`,
    object: "chat.completion",
    created: Math.floor(Date.now() / 1000),
    model: MODEL,
    choices: [
      {
        index: 0,
        message: { role: "assistant", content },
        finish_reason: "stop",
      },
    ],
    usage: usage(promptTokens(body.messages ?? []), Math.ceil(content.length / 4)),
  });
  call.outcome = "complete";
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", "http://provider");
  try {
    if (request.method === "GET" && url.pathname === "/health") return json(response, 200, {});
    if (request.method === "GET" && url.pathname === "/_double/script")
      return json(response, 200, { answer: ANSWER, tokens: TOKENS, tokenDelayMs: TOKEN_DELAY_MS });
    if (request.method === "GET" && url.pathname === "/_double/calls")
      return json(response, 200, { calls });
    if (request.method === "POST" && url.pathname === "/_double/route") {
      const { match, decision } = JSON.parse(await readBody(request));
      if (typeof match !== "string" || match === "") return json(response, 400, { error: "match" });
      if (typeof decision !== "object" || decision === null) {
        return json(response, 400, { error: "decision" });
      }
      for (const [name, value] of Object.entries(decision)) {
        if (ROUTABLE[name] === undefined || typeof value !== ROUTABLE[name]) {
          return json(response, 400, { error: name });
        }
      }
      routes.set(match, decision);
      return json(response, 200, {});
    }
    if (
      request.method === "POST" &&
      (url.pathname === "/_double/hold" || url.pathname === "/_double/release")
    ) {
      const { match } = JSON.parse(await readBody(request));
      if (typeof match !== "string" || match === "") return json(response, 400, { error: "match" });
      (url.pathname === "/_double/hold" ? hold : release)(match);
      return json(response, 200, {});
    }

    if (request.headers.authorization !== `Bearer ${API_KEY}`) {
      return json(response, 401, {
        error: {
          message: "Invalid API key",
          type: "authentication_error",
          code: "invalid_api_key",
        },
      });
    }
    if (request.method === "GET" && url.pathname === "/v1/models") {
      return json(response, 200, {
        object: "list",
        data: [
          {
            id: MODEL,
            object: "model",
            created: 0,
            owned_by: "eulen-e2e",
            effort: { supported_levels: ["low", "high", "max"], default_level: "high" },
          },
        ],
      });
    }
    if (request.method === "POST" && url.pathname === "/v1/chat/completions") {
      const body = JSON.parse(await readBody(request));
      const purpose = String(request.headers["x-eulen-purpose"] ?? "");
      if (body.model !== MODEL) return refuse(response, 404, `Model "${body.model}" not found.`);
      const call = {
        at: new Date().toISOString(),
        purpose,
        stream: body.stream === true,
        effort: body.reasoning_effort ?? null,
        user: lastUser(body.messages ?? []),
        outcome: "open",
      };
      calls.push(call);
      log("call", { purpose, stream: call.stream, effort: call.effort });
      if (body.stream === true) {
        if (body.stream_options?.include_usage !== true)
          return refuse(response, 400, "stream_options.include_usage must be true.");
        return await stream(request, response, body, call);
      }
      return await complete(response, body, purpose, call);
    }
    return refuse(response, 404, `No route for ${request.method} ${url.pathname}.`);
  } catch (error) {
    log("failed", { error: String(error) });
    if (!response.headersSent) refuse(response, 400, "The request could not be read.");
    else response.end();
  }
});

server.listen(PORT, "0.0.0.0", () => {
  log("scripted provider listening", {
    port: PORT,
    model: MODEL,
    tokens: TOKENS.length,
    tokenDelayMs: TOKEN_DELAY_MS,
  });
});
