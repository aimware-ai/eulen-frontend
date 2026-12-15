import { z } from "zod";

/**
 * Zod, as the app uses it: without compiled parsers. The production CSP has no 'unsafe-eval' and
 * enforces Trusted Types (FRONTEND_TECH_STACK.md §8.2). Zod builds its fast object parsers with
 * `new Function`, and checks whether it may when each object schema is created, a check the browser
 * reports as a violation. With `jitless`, it never tries.
 *
 * Every module takes `z` from here, never from "zod" itself (lint enforces it), so the setting is in
 * place before any schema exists, whatever order the modules load in.
 */
z.config({ jitless: true });

export { z };

/**
 * A schema built the first time it is needed rather than when its module loads, for modules every page
 * loads first (the route tree's address checks, the API client). Building schemas is the first use of
 * Zod's code on a page, and in the module evaluation that precedes the first screen it lengthens one long
 * task (FRONTEND_TECH_STACK.md §8.1 B, Total Blocking Time); most pages never need these at all.
 */
export function lazySchema<T extends z.ZodType>(build: () => T): () => T {
  let schema: T | undefined;
  return () => {
    schema ??= build();
    return schema;
  };
}
