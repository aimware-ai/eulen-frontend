/**
 * Checks every object the Stripe stand-in (`server.mjs`) returns or sends against Stripe's own published
 * OpenAPI description, at the API version the backend's Stripe SDK pins, so the stand-in cannot drift
 * into shapes Stripe never returns (21-plans-usage-billing-architecture.md §16.3).
 *
 * The description is `stripe/openapi`'s `latest/openapi.spec3.sdk.json` at the commit pinned below (tag
 * `v2603`), whose `info.version` is the version eulen-backend's `stripe` 17.1.0 sends
 * (`stripe/_api_version.py`: `2026-11-18.endive`); the check refuses to run against any other. When the
 * backend's SDK moves, move `SPEC_COMMIT` to the `stripe/openapi` commit of its version, and
 * `API_VERSION` in `objects.mjs` with it.
 *
 * For each object: every property the schema requires is present; every property present is one the
 * schema declares (nothing invented); every value has the schema's type, nullability and enum; an
 * expandable field is an id or the object it names; nested objects and lists are checked the same way.
 * An event's `data.object` is checked against the schema of the object it carries.
 *
 * Usage: node e2e/backend-stack/stripe/check-shapes.mjs   (downloads the description once, to the
 * system's temporary directory; `STRIPE_OPENAPI_FILE` names a local copy instead)
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { API_VERSION, samples } from "./objects.mjs";

const SPEC_COMMIT = "3ecf9b6dc6393a115c1e3170b62a448467387f7d";
const SPEC_URL = `https://raw.githubusercontent.com/stripe/openapi/${SPEC_COMMIT}/latest/openapi.spec3.sdk.json`;

async function loadSpec() {
  const local = process.env["STRIPE_OPENAPI_FILE"];
  const cached = local ?? join(tmpdir(), `stripe-openapi-${SPEC_COMMIT}.json`);
  if (!existsSync(cached)) {
    if (local !== undefined) throw new Error(`STRIPE_OPENAPI_FILE ${local} does not exist.`);
    const response = await fetch(SPEC_URL);
    if (!response.ok) throw new Error(`${SPEC_URL} answered ${response.status}.`);
    writeFileSync(cached, await response.text());
  }
  return JSON.parse(readFileSync(cached, "utf8"));
}

const spec = await loadSpec();
if (spec.info?.version !== API_VERSION) {
  process.stderr.write(
    `The description is for ${spec.info?.version}, and the stand-in speaks ${API_VERSION}.\n`,
  );
  process.exit(1);
}
const schemas = spec.components.schemas;

function resolve(schema) {
  return schema?.$ref === undefined ? schema : schemas[schema.$ref.split("/").pop()];
}

/** The problems with `value` against `schema`, each with its path; none if it conforms. */
function check(value, schema, path) {
  const resolved = resolve(schema);
  if (resolved === undefined) return [`${path}: no schema`];
  if (value === null) return resolved.nullable === true ? [] : [`${path}: null, and not nullable`];
  if (resolved.anyOf !== undefined) {
    const attempts = resolved.anyOf.map((branch) => check(value, branch, path));
    if (attempts.some((problems) => problems.length === 0)) return [];
    // The branch of the value's own kind says the most: an object for an object, a string for an id.
    return attempts.reduce((best, problems) => (problems.length < best.length ? problems : best));
  }
  switch (resolved.type) {
    case "string":
      if (typeof value !== "string") return [`${path}: ${JSON.stringify(value)} is not a string`];
      if (resolved.enum !== undefined && !resolved.enum.includes(value))
        return [`${path}: "${value}" is not one of ${resolved.enum.join(", ")}`];
      return [];
    case "integer":
      return Number.isInteger(value) ? [] : [`${path}: ${JSON.stringify(value)} is not an integer`];
    case "number":
      return typeof value === "number" ? [] : [`${path}: ${JSON.stringify(value)} is not a number`];
    case "boolean":
      if (typeof value !== "boolean") return [`${path}: ${JSON.stringify(value)} is not a boolean`];
      return resolved.enum !== undefined && !resolved.enum.includes(value)
        ? [`${path}: ${value} is not allowed`]
        : [];
    case "array":
      if (!Array.isArray(value)) return [`${path}: not an array`];
      return value.flatMap((item, index) => check(item, resolved.items, `${path}[${index}]`));
    case "object":
    case undefined: {
      if (typeof value !== "object" || Array.isArray(value)) return [`${path}: not an object`];
      const properties = resolved.properties;
      if (properties === undefined) {
        // A map (`metadata`), or an object Stripe leaves open.
        const extra = resolved.additionalProperties;
        if (extra === undefined || extra === true || extra === false) return [];
        return Object.entries(value).flatMap(([key, item]) => check(item, extra, `${path}.${key}`));
      }
      const problems = [];
      for (const key of resolved.required ?? []) {
        if (!(key in value)) problems.push(`${path}.${key}: required, and missing`);
      }
      for (const [key, item] of Object.entries(value)) {
        if (!(key in properties)) {
          problems.push(`${path}.${key}: not a property Stripe declares`);
          continue;
        }
        problems.push(...check(item, properties[key], `${path}.${key}`));
      }
      return problems;
    }
    default:
      return [`${path}: unchecked type ${resolved.type}`];
  }
}

let failed = 0;
let checked = 0;
for (const { name, object } of samples()) {
  const kind = object.object;
  // A list has no schema of its own: it is the response of the path that lists it.
  const schema =
    kind === "list"
      ? spec.paths[object.url]?.get?.responses?.["200"]?.content?.["application/json"]?.schema
      : schemas[kind];
  if (schema === undefined) {
    failed += 1;
    process.stdout.write(`FAIL ${name}: no schema named "${kind}"\n`);
    continue;
  }
  const problems = check(object, schema, kind);
  if (kind === "event") {
    const carried = object.data.object;
    problems.push(
      ...check(carried, schemas[carried.object], `event.data.object(${carried.object})`),
    );
    if (!schema.properties.type.enum.includes(object.type))
      problems.push(`event.type: "${object.type}" is not an event type Stripe sends`);
  }
  checked += 1;
  if (problems.length === 0) {
    process.stdout.write(`ok   ${name}\n`);
  } else {
    failed += 1;
    process.stdout.write(`FAIL ${name}\n${problems.map((line) => `       ${line}`).join("\n")}\n`);
  }
}
process.stdout.write(
  `\n${checked - failed} of ${checked} shapes conform to Stripe's description (${spec.info.version}).\n`,
);
process.exit(failed === 0 ? 0 : 1);
