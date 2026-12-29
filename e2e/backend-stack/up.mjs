/**
 * Starts the real-backend stack (`compose.yaml` beside this file) with fresh secrets, and waits until
 * the API answers ready. Cross-platform: Node and Docker Compose, nothing else.
 *
 * 1. `../auth-server/keys.mjs`: a fresh signing key and admin secret for GoTrue.
 * 2. `.env` here: fresh keys for the scripted provider, the Stripe stand-in (a secret key and a webhook
 *    signing secret), the backend's operator surface and the staff's sessions. The backend calls the scripted provider,
 *    or a real one when `INFERENCE_API_KEY` is set in the environment (with `INFERENCE_BASE_URL`,
 *    `INFERENCE_MODEL` and `INFERENCE_PROVIDER`, which default to the served configuration of
 *    eulen-backend `eval/economics/calibration.env`); that key is never written anywhere.
 * 3. Names the eulen-backend commit being built (`EULEN_BACKEND_DIR`, default the sibling checkout
 *    `../eulen-backend`), against the one these tests are pinned to (`backend-commit.txt`).
 * 4. `docker compose up --build --wait` for the backend's API, its turn, Stripe-event and ingestion
 *    workers, the object storage (with its bucket and CORS rule), the provider, the Stripe stand-in
 *    with its TLS edge, and the admin with the console behind it, with what they depend on (the sign-in stack's web image is not started).
 *
 * Usage: node e2e/backend-stack/up.mjs
 */
import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const compose = resolve(here, "compose.yaml");

function say(line) {
  process.stdout.write(`${line}\n`);
}

function fail(message) {
  process.stderr.write(`up: ${message}\n`);
  process.exit(1);
}

// The backend checkout. Compose reads the same variable, relative to this directory.
const backendDir = resolve(here, process.env["EULEN_BACKEND_DIR"] ?? "../../../eulen-backend");
if (!existsSync(resolve(backendDir, "pyproject.toml"))) {
  fail(
    `No eulen-backend checkout at ${backendDir}. Clone it beside this repository, or set EULEN_BACKEND_DIR to its path.`,
  );
}
process.env["EULEN_BACKEND_DIR"] = backendDir;

const pinned = readFileSync(resolve(here, "backend-commit.txt"), "utf8").trim();
let commit = "unknown (not a git checkout)";
let dirty = false;
try {
  commit = execFileSync("git", ["-C", backendDir, "rev-parse", "HEAD"], {
    encoding: "utf8",
  }).trim();
  dirty =
    execFileSync("git", ["-C", backendDir, "status", "--porcelain"], {
      encoding: "utf8",
    }).trim() !== "";
} catch {
  // Not a git checkout (a source archive): built as it is, and said so below.
}
say(`eulen-backend: ${backendDir}`);
say(`  commit ${commit}${dirty ? " with uncommitted changes" : ""}`);
if (commit !== pinned) {
  say(
    `  note: these tests are pinned to ${pinned} (backend-commit.txt); this run builds another commit.`,
  );
}

// 1. The sign-in server's keys.
const keys = spawnSync(process.execPath, [resolve(here, "../auth-server/keys.mjs")], {
  stdio: "inherit",
});
if (keys.status !== 0) fail("../auth-server/keys.mjs failed.");

// 2. The stack's own keys, in `.env` here, which Compose reads for `compose.yaml`'s values: the scripted
// provider's, the Stripe stand-in's secret key and webhook signing secret (in Stripe's formats), the
// operator surface's, which the tests sign institutions' provisioning with, and the one the console
// signs staff sessions with. A real provider's settings
// stay in this process's environment, which Compose reads first: never on disk.
const fresh = () => randomBytes(32).toString("base64url");
writeFileSync(
  resolve(here, ".env"),
  [
    `PROVIDER_API_KEY=${fresh()}`,
    `STRIPE_SECRET_KEY=sk_test_e2e${randomBytes(24).toString("hex")}`,
    `STRIPE_WEBHOOK_SECRET=whsec_${randomBytes(24).toString("hex")}`,
    `ADMIN_API_SECRET=${fresh()}`,
    `CONSOLE_SESSION_SECRET=${fresh()}`,
    "",
  ].join("\n"),
);
const real = process.env["INFERENCE_API_KEY"];
if (real !== undefined && real !== "") {
  // eulen-backend `eval/economics/calibration.env`: the served configuration.
  process.env["INFERENCE_BASE_URL"] ??= "https://api.deepseek.com";
  process.env["INFERENCE_MODEL"] ??= "deepseek-flash";
  process.env["INFERENCE_PROVIDER"] ??= "deepseek";
  say(
    `inference: ${process.env["INFERENCE_BASE_URL"]}, model ${process.env["INFERENCE_MODEL"]} (a real provider)`,
  );
} else {
  for (const name of ["INFERENCE_BASE_URL", "INFERENCE_MODEL", "INFERENCE_PROVIDER"]) {
    if (process.env[name] !== undefined) fail(`${name} is set without INFERENCE_API_KEY.`);
  }
  say("inference: the scripted provider (provider/server.mjs)");
}

// 3. Up, and wait for every health check.
const up = spawnSync(
  "docker",
  [
    "compose",
    "-f",
    compose,
    "up",
    "--build",
    "--wait",
    "--wait-timeout",
    "900",
    "backend-api",
    "backend-worker",
    "backend-worker-post-turn",
    "backend-worker-ingest",
    "backend-scheduler",
    "backend-worker-scheduled",
    "storage",
    "provider",
    "stripe",
    "stripe-edge",
    "admin",
  ],
  { stdio: "inherit", env: process.env },
);
if (up.status !== 0) {
  fail(`docker compose up failed. Logs: docker compose -f ${compose} logs`);
}
say(
  "Ready: API http://localhost:8000, sign-in http://localhost:9999, mail http://localhost:8025, storage http://127.0.0.1:7070, Stripe stand-in http://127.0.0.1:12111 (payment page https://localhost:12443), admin http://localhost:8083.",
);
