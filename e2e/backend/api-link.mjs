/**
 * The network between the page and eulen-backend's API, which a test can cut. The real-backend tests'
 * build sends every API request here (`playwright.backend.config.ts`, `VITE_API_URL`), and this passes
 * each one to the API unchanged, streaming both ways.
 *
 * `POST /__e2e/drop?ms=N` cuts the link the way a lost network does: every open connection is
 * destroyed mid-stream, and for `N` milliseconds every new one is refused, before the link comes back.
 * Playwright's offline emulation cannot do this: it refuses new requests but leaves a stream that is
 * already open running.
 *
 * `POST /__e2e/lose-answer?method=M&path=P` loses the answer to the next `M P` request: the request
 * reaches the API, which handles it whole; the page gets the answer's status line and headers, and then
 * its connection is cut before the body, as when a network fails mid-answer. `GET /__e2e/lost` lists the
 * answers lost so far.
 *
 * Usage: node e2e/backend/api-link.mjs   (LINK_PORT, default 8001; API_ORIGIN, default
 * http://127.0.0.1:8000)
 */
import { createServer, request as forward } from "node:http";

const PORT = Number(process.env["LINK_PORT"] ?? "8001");
const API = new URL(process.env["API_ORIGIN"] ?? "http://127.0.0.1:8000");

/** @type {Set<import("node:net").Socket>} */
const open = new Set();
let downUntil = 0;
/** The requests whose next answer is to be lost: `{ method, path }`, each used once. */
const losing = [];
/** The answers lost, for the tests: `{ method, path, status }`. */
const lost = [];

const server = createServer((incoming, outgoing) => {
  const url = new URL(incoming.url ?? "/", "http://link");
  if (url.pathname === "/__e2e/health") {
    outgoing.writeHead(204).end();
    return;
  }
  if (incoming.method === "POST" && url.pathname === "/__e2e/drop") {
    const ms = Number(url.searchParams.get("ms") ?? "0");
    downUntil = Date.now() + (Number.isFinite(ms) && ms > 0 ? ms : 0);
    let cut = 0;
    for (const socket of open) {
      if (socket === incoming.socket) continue;
      socket.destroy();
      cut += 1;
    }
    outgoing.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ cut }));
    return;
  }
  if (incoming.method === "POST" && url.pathname === "/__e2e/lose-answer") {
    losing.push({
      method: url.searchParams.get("method") ?? "POST",
      path: url.searchParams.get("path") ?? "",
    });
    outgoing.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ losing }));
    return;
  }
  if (incoming.method === "GET" && url.pathname === "/__e2e/lost") {
    outgoing.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ lost }));
    return;
  }
  const armed = losing.findIndex(
    (entry) => entry.method === incoming.method && entry.path === url.pathname,
  );
  if (armed !== -1) losing.splice(armed, 1);
  const upstream = forward(
    {
      host: API.hostname,
      port: API.port,
      method: incoming.method,
      path: incoming.url,
      headers: { ...incoming.headers, host: API.host },
    },
    (answer) => {
      if (armed !== -1) {
        // The API answered in full, and the connection fails after the answer's headers, before its
        // body: the page's request fails as a network failure, which no engine repeats on its own (a
        // connection closed before any byte of an answer is one a browser may silently send again).
        outgoing.writeHead(answer.statusCode ?? 502, answer.rawHeaders);
        outgoing.flushHeaders();
        answer.resume();
        answer.on("end", () => {
          lost.push({ method: incoming.method, path: url.pathname, status: answer.statusCode });
          setTimeout(() => incoming.socket.destroy(), 50);
        });
        return;
      }
      outgoing.writeHead(answer.statusCode ?? 502, answer.rawHeaders);
      answer.pipe(outgoing);
    },
  );
  upstream.on("error", () => incoming.socket.destroy());
  // The response's own close (its end, or its connection's), not the socket's: a kept-alive socket
  // carries many requests, and a listener added to it per request would pile up.
  outgoing.on("close", () => upstream.destroy());
  incoming.pipe(upstream);
});

server.on("connection", (socket) => {
  if (Date.now() < downUntil) {
    socket.destroy();
    return;
  }
  open.add(socket);
  socket.on("close", () => open.delete(socket));
});

server.listen(PORT, "127.0.0.1");
