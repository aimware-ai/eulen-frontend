import type { GrammarState, LanguageRegistration, ThemeRegistration, ThemedToken } from "shiki";
import { createHighlighterCore, type HighlighterCore } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import { logger } from "../../lib/log/log";

/**
 * Code highlighting, loaded only when an answer shows a code block (FRONTEND_TECH_STACK.md §8.1 D).
 * Shiki's core runs on its JavaScript regular-expression engine, so nothing needs WebAssembly or
 * `eval`, which the CSP refuses (§8.2).
 *
 * Only the languages below are highlighted, each loaded the first time an answer uses it, so each is
 * its own small chunk and no grammar outgrows the byte budget for a chunk; a block in any other
 * language is shown as plain code, every character kept.
 *
 * The theme is Eulen's own: each kind of token is a role whose color is a token in
 * `src/styles/tokens-color.css`, so code follows the four appearances and forced colors like the rest
 * of the page, and no theme's colors reach it. Shiki needs a color per scope, so each role is written
 * as a placeholder that `colorReplacements` turns into the token. The approved palette has no colors
 * for code (06-color.md §4: brand, state and chart colors each keep their one job), so the roles are
 * the neutrals for now: comments recede, keywords carry weight.
 */

type Grammar = () => Promise<{ default: LanguageRegistration[] }>;

/** Each language highlighted, by Shiki's name, with the grammar module that defines it. */
const GRAMMARS: Record<string, Grammar> = {
  bat: () => import("@shikijs/langs/bat"),
  c: () => import("@shikijs/langs/c"),
  cpp: () => import("@shikijs/langs/cpp"),
  csharp: () => import("@shikijs/langs/csharp"),
  css: () => import("@shikijs/langs/css"),
  dart: () => import("@shikijs/langs/dart"),
  diff: () => import("@shikijs/langs/diff"),
  docker: () => import("@shikijs/langs/docker"),
  "fortran-free-form": () => import("@shikijs/langs/fortran-free-form"),
  go: () => import("@shikijs/langs/go"),
  graphql: () => import("@shikijs/langs/graphql"),
  haskell: () => import("@shikijs/langs/haskell"),
  html: () => import("@shikijs/langs/html"),
  ini: () => import("@shikijs/langs/ini"),
  java: () => import("@shikijs/langs/java"),
  javascript: () => import("@shikijs/langs/javascript"),
  json: () => import("@shikijs/langs/json"),
  jsonc: () => import("@shikijs/langs/jsonc"),
  jsx: () => import("@shikijs/langs/jsx"),
  julia: () => import("@shikijs/langs/julia"),
  kotlin: () => import("@shikijs/langs/kotlin"),
  latex: () => import("@shikijs/langs/latex"),
  lua: () => import("@shikijs/langs/lua"),
  make: () => import("@shikijs/langs/make"),
  markdown: () => import("@shikijs/langs/markdown"),
  matlab: () => import("@shikijs/langs/matlab"),
  perl: () => import("@shikijs/langs/perl"),
  php: () => import("@shikijs/langs/php"),
  powershell: () => import("@shikijs/langs/powershell"),
  prolog: () => import("@shikijs/langs/prolog"),
  python: () => import("@shikijs/langs/python"),
  r: () => import("@shikijs/langs/r"),
  ruby: () => import("@shikijs/langs/ruby"),
  rust: () => import("@shikijs/langs/rust"),
  scala: () => import("@shikijs/langs/scala"),
  scheme: () => import("@shikijs/langs/scheme"),
  scss: () => import("@shikijs/langs/scss"),
  shellscript: () => import("@shikijs/langs/shellscript"),
  sql: () => import("@shikijs/langs/sql"),
  swift: () => import("@shikijs/langs/swift"),
  toml: () => import("@shikijs/langs/toml"),
  tsx: () => import("@shikijs/langs/tsx"),
  typescript: () => import("@shikijs/langs/typescript"),
  xml: () => import("@shikijs/langs/xml"),
  yaml: () => import("@shikijs/langs/yaml"),
};

/** Other names an answer gives these languages (Shiki's own aliases for them). */
const ALIASES: Record<string, string> = {
  batch: "bat",
  "c#": "csharp",
  "c++": "cpp",
  cjs: "javascript",
  cmd: "bat",
  cs: "csharp",
  cts: "typescript",
  dockerfile: "docker",
  f90: "fortran-free-form",
  f95: "fortran-free-form",
  gql: "graphql",
  golang: "go",
  hs: "haskell",
  jl: "julia",
  js: "javascript",
  kt: "kotlin",
  kts: "kotlin",
  makefile: "make",
  md: "markdown",
  mjs: "javascript",
  mts: "typescript",
  ps: "powershell",
  ps1: "powershell",
  py: "python",
  rb: "ruby",
  rs: "rust",
  sh: "shellscript",
  shell: "shellscript",
  bash: "shellscript",
  zsh: "shellscript",
  tex: "latex",
  ts: "typescript",
  yml: "yaml",
};

const KEYWORD = "#000001";
const STRING = "#000002";
const COMMENT = "#000003";
const CONSTANT = "#000004";
const TEXT = "#000005";

const THEME: ThemeRegistration = {
  name: "eulen",
  type: "light",
  fg: TEXT,
  bg: TEXT,
  colorReplacements: {
    [KEYWORD]: "var(--color-code-keyword)",
    [STRING]: "var(--color-code-string)",
    [COMMENT]: "var(--color-code-comment)",
    [CONSTANT]: "var(--color-code-constant)",
    [TEXT]: "var(--color-code-text)",
  },
  settings: [
    { settings: { foreground: TEXT } },
    { scope: ["comment", "punctuation.definition.comment"], settings: { foreground: COMMENT } },
    {
      scope: ["keyword", "storage", "storage.type", "storage.modifier", "keyword.operator.new"],
      settings: { foreground: KEYWORD, fontStyle: "bold" },
    },
    // Operators and punctuation read as text: weight is for the words that shape the code.
    {
      scope: ["keyword.operator", "punctuation"],
      settings: { foreground: TEXT, fontStyle: "" },
    },
    {
      scope: ["string", "string.quoted", "string.template", "markup.inline.raw"],
      settings: { foreground: STRING },
    },
    {
      scope: [
        "constant",
        "constant.numeric",
        "constant.language",
        "constant.character",
        "support.constant",
        "variable.language",
      ],
      settings: { foreground: CONSTANT },
    },
  ],
};

/** One highlighted span: its text, the color role it is drawn in, and whether it carries weight. */
export interface Token {
  content: string;
  color: string | undefined;
  strong: boolean;
}

export type Highlighted = Token[][];

/** Shiki's `FontStyle.Bold` flag. */
const BOLD = 2;

function read(lines: ThemedToken[][]): Highlighted {
  return lines.map((line) =>
    line.map((token) => ({
      content: token.content,
      color: token.color,
      strong: ((token.fontStyle ?? 0) & BOLD) !== 0,
    })),
  );
}

/** The Shiki name of a fence language this module highlights, or `null`. */
export function languageOf(fence: string): string | null {
  const name = fence.trim().toLowerCase();
  const known = ALIASES[name] ?? name;
  return Object.hasOwn(GRAMMARS, known) ? known : null;
}

/*
 * Shiki stops reading a line after its time limit (500 ms by default) and leaves the rest of that line
 * in one color, rather than hold the page on a pathological pattern; the text is always whole.
 */
let core: Promise<HighlighterCore> | null = null;

function highlighter(): Promise<HighlighterCore> {
  core ??= createHighlighterCore({
    themes: [THEME],
    langs: [],
    engine: createJavaScriptRegexEngine({ forgiving: true }),
  });
  return core;
}

const log = logger("answer");

/** Each language's grammar as it loads, and the highlighter once it has. */
const loading = new Map<string, Promise<void>>();
const loaded = new Map<string, HighlighterCore>();

function load(name: string): Promise<void> {
  let pending = loading.get(name);
  if (pending === undefined) {
    const grammar = GRAMMARS[name];
    pending =
      grammar === undefined
        ? Promise.reject(new Error(`No grammar for ${name}`))
        : Promise.all([highlighter(), grammar()]).then(([shiki, module]) =>
            shiki.loadLanguage(...module.default),
          );
    loading.set(name, pending);
  }
  return pending;
}

/** Finished blocks, by language and text, so a block drawn again is not tokenized again. */
const finished = new Map<string, Highlighted>();
const FINISHED_LIMIT = 200;

/**
 * The last block still arriving in each language: its complete lines, their tokens and the grammar's
 * state after them. As an answer streams, a block grows at its end, so only its new lines are read.
 */
const growing = new Map<string, { prefix: string; rows: ThemedToken[][]; state: GrammarState }>();

function tokenize(shiki: HighlighterCore, code: string, name: string): ThemedToken[][] {
  const cached = growing.get(name);
  const usable = cached !== undefined && code.startsWith(cached.prefix) ? cached : undefined;
  let prefix = usable?.prefix ?? "";
  let rows = usable?.rows ?? [];
  let state = usable?.state;
  const complete = code.lastIndexOf("\n") + 1;
  if (complete > prefix.length) {
    const part = shiki.codeToTokens(code.slice(prefix.length, complete), {
      lang: name,
      theme: "eulen",
      ...(state === undefined ? {} : { grammarState: state }),
    });
    // The part ends with a line break, so its last line is the empty one after it.
    rows = [...rows, ...part.tokens.slice(0, -1)];
    prefix = code.slice(0, complete);
    if (part.grammarState !== undefined) {
      state = part.grammarState;
      growing.set(name, { prefix, rows, state });
    }
  }
  const tail = shiki.codeToTokens(code.slice(complete), {
    lang: name,
    theme: "eulen",
    ...(state === undefined ? {} : { grammarState: state }),
  });
  return [...rows, ...tail.tokens];
}

/**
 * Highlights `code` as the fence language `language`. Answers at once when the language has loaded,
 * and otherwise through `done` once it has; `null` with no call to `done` for a language this module
 * does not highlight, which stays plain text. `incomplete` marks a block still arriving: its result is
 * superseded by the next update, so it is not kept.
 */
export function highlight(
  code: string,
  language: string,
  incomplete: boolean,
  done: (result: Highlighted) => void,
): Highlighted | null {
  const name = languageOf(language);
  if (name === null) return null;
  const key = `${name}\n${code}`;
  const kept = finished.get(key);
  if (kept !== undefined) return kept;

  const run = (shiki: HighlighterCore): Highlighted => {
    const result = read(tokenize(shiki, code, name));
    if (!incomplete) {
      if (finished.size >= FINISHED_LIMIT) {
        const oldest = finished.keys().next().value;
        if (oldest !== undefined) finished.delete(oldest);
      }
      finished.set(key, result);
    }
    return result;
  };

  const ready = loaded.get(name);
  if (ready !== undefined) return run(ready);
  load(name)
    .then(() => highlighter())
    .then((shiki) => {
      loaded.set(name, shiki);
      done(run(shiki));
    })
    .catch((error: unknown) => {
      // The block stays readable as plain code; only its highlighting is missing.
      loading.delete(name);
      log.warn("A code grammar could not load: {error}", { error });
    });
  return null;
}
