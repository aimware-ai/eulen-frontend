/**
 * Writes `.env.generated` beside this file: a fresh ES256 signing key and admin secret for the test
 * auth server, made on every start, so no signing key is ever committed. The shape follows
 * `eulen-backend`'s identity bake-off (`tools/identity_bakeoff/candidates/supabase.py`): one
 * asymmetric key that signs (the backend refuses HS256 access tokens) and the symmetric entry GoTrue
 * needs for its admin API.
 *
 * Usage: node e2e/auth-server/keys.mjs
 */
import { generateKeyPairSync, randomBytes, randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const { privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const signing = {
  ...privateKey.export({ format: "jwk" }),
  kid: randomUUID(),
  alg: "ES256",
  use: "sig",
  key_ops: ["sign", "verify"],
};
const secret = randomBytes(32).toString("base64url");
const admin = { kty: "oct", k: Buffer.from(secret).toString("base64url"), alg: "HS256" };

const lines = [
  `GOTRUE_JWT_SECRET=${secret}`,
  `GOTRUE_JWT_KEYS=${JSON.stringify([signing, admin])}`,
];
writeFileSync(fileURLToPath(new URL("./.env.generated", import.meta.url)), `${lines.join("\n")}\n`);
