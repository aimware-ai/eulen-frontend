# The real-backend stack

A real `eulen-backend` for the end-to-end tests of the conversation engine and the Chat screen (`CLAUDE.md` §9, "Real backend"; `FRONTEND_TECH_STACK.md` §3.13). How to run it is in the repository's `README.md` ("Testing against a real backend").

**What runs** (`compose.yaml`, Compose project `eulen-backend-e2e`):

| Service | What it is | Pinned |
|---|---|---|
| `backend-migrate` | `alembic upgrade head`, once, before anything starts (`railway.json` `preDeployCommand`) | the backend image below |
| `backend-api` | the API, `uvicorn eulen.main:create_app --factory` (`Procfile` `api`), on <http://localhost:8000> | the backend image below |
| `backend-worker` | `python -m eulen.worker interactive` (`Procfile` `worker-interactive`): every chat turn runs here | the backend image below |
| `backend-worker-ingest` | `python -m eulen.worker long_running` (`Procfile` `worker-long-running`): reads every attachment (`ingest_attachment`) | the backend image below |
| `storage` | VersityGW, an S3-compatible gateway that enforces a bucket's CORS rule as S3 and R2 do, on <http://127.0.0.1:7070>, in the API's network namespace, so the browser and the containers reach the same signed host | `versity/versitygw:v1.11.0` by digest |
| `storage-init` | makes the bucket and puts the attachment bucket's local CORS rule on it (eulen-backend `tools/bucket_cors.py`, PR #155: `PUT` and `GET`, `content-type`, five minutes, from `http://localhost:5173`, `http://localhost:8080` and `http://127.0.0.1:4180`), through the backend's own storage client | the backend image below |
| `backend-db` | Postgres 18 with pgvector | `pgvector/pgvector:pg18` by digest, the image `eulen-backend`'s CI runs |
| `redis` | Redis 8 | `redis:8-alpine` by digest, the image `eulen-backend`'s CI runs |
| `provider` | the scripted model provider (`provider/server.mjs`), on <http://localhost:8090> | `node:26-alpine` by digest |
| `auth`, `db`, `mail` | the sign-in stack of `../auth-server` (GoTrue, its Postgres, the mail sink), included unchanged | as pinned there |

- **The backend image** is built from the checkout at `EULEN_BACKEND_DIR` (default `../eulen-backend`, beside this repository), the way Nixpacks installs it: Python 3.13 by digest, uv 0.11.21 (the release `eulen-backend`'s CI pins) by digest, and `uv sync --frozen --no-dev` against its `uv.lock`. **The commit is the checkout's**: `backend-commit.txt` names the one these tests are pinned to, which CI checks out; `up.mjs` names the commit it builds and says when it differs. To test another commit, check it out in the backend repository (or point `EULEN_BACKEND_DIR` at another checkout) and run `up.mjs` again; when the tests should follow it, change `backend-commit.txt` in the same change.
- **The backend runs its `local` profile** (`config/local.py`), where every dependency is optional, configured with what a turn needs: Postgres, Redis, the identity provider (GoTrue's issuer, and its JWKS inside the Compose network), CORS for the test page (`http://127.0.0.1:4180`), the production image of `../auth-server` (`http://localhost:8080`) and `pnpm dev` (`http://localhost:5173`), and the inference provider. Email, web search and the model gateway (embeddings, reranking) are not configured, and the backend reports each as not configured, as it is designed to; the router is told no retrieval is needed, and a turn runs without them. Post-turn work (titles, memory) runs on a worker this stack does not start, so a thread stays "Untitled" here. Without the backend's `ingest` dependency group, attachments of the text, table, notebook and citation types are read; PDF, Word and PowerPoint need that group, and pictures and audio their own engines, none of which is configured. A text file reaches `ready` in well under a second; a picture's bytes under a text file's name fail `type_rejected`.

**The object storage stands in for Cloudflare R2**, which production uses: VersityGW speaks the same S3 API and enforces a bucket's CORS rule the way R2 documents it (a preflight from an unlisted origin is refused; a `PUT` whose length or type differs from the signed ones fails its signature), which is what the browser's upload depends on. Where they differ (VersityGW also sends `Access-Control-Allow-Credentials` and exposes `ETag`), nothing here relies on it. R2 itself is not exercised by these tests.

**The model provider is the one test double of the backend's own dependencies**, at the external boundary. `provider/server.mjs` speaks the OpenAI-compatible HTTP shape `eulen-backend` `eulen/inference/client.py` sends through the `openai` SDK, read from its source:

- `GET /v1/models`: the catalogue the readiness probe reads, with `effort.supported_levels`.
- `POST /v1/chat/completions`, `stream: true` (the student's answer, `X-Eulen-Purpose: chat`): one chunk per token of a known answer (numbered words, `w001 ` to `w060 `), `TOKEN_DELAY_MS` apart (150 by default; `TOKEN_COUNT` 60), then `finish_reason: "stop"`, then the `usage` chunk the backend meters from (`stream_options.include_usage` is required), then `[DONE]`. A stream the backend closes early (a stop) is recorded as closed.
- `POST /v1/chat/completions`, `stream: false`, with a `json_schema` response format (structured calls): answered by `X-Eulen-Purpose`. `router` gets a `RoutingDecision` that needs no retrieval. Any other purpose is refused with a `400` naming it, so a call the backend starts making shows as a failure to script here, never a guess.
- It requires `Authorization: Bearer <PROVIDER_API_KEY>`, a fresh key `up.mjs` writes to `.env` here (ignored by git) on every start.
- `GET /_double/script` and `GET /_double/calls` give the tests the answer and every call received.

**A real provider instead.** Set `INFERENCE_API_KEY` in the environment before `up.mjs`; `INFERENCE_BASE_URL`, `INFERENCE_MODEL` and `INFERENCE_PROVIDER` default to the served configuration in `eulen-backend` `eval/economics/calibration.env` (`https://api.deepseek.com`, `deepseek-flash`, `deepseek`). The key passes from your environment to the containers through Compose, and is never written to a file. The model must be one `eulen-backend` has a price for, or it refuses to start. The tests in `e2e/backend` skip themselves against a real provider, whose answers are not known in advance; the stack is then for running the app against.

**Seeds.** None at start. Each test makes a confirmed account through GoTrue's admin API and signs in with a password; the account is provisioned in `eulen-backend` by its first request (`GET /v1/me`), as a student's is. A new account is on Idle, whose free session is one chat turn (`eulen/accounts/credits.py`, §32.110); a test that needs a second turn puts its account on Plus with `plan.py`, which calls `transition`, the function the backend's Stripe webhook calls.

**Keys.** `../auth-server/keys.mjs` makes GoTrue's signing key, and `up.mjs` the provider's, on every start. Nothing secret is committed.
