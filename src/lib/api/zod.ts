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
