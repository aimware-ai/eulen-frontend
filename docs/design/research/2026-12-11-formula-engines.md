# Spreadsheet formula engines for the Writer: evaluation

Date: 2026-12-11. Machine: Windows 11, Node 26.13.0, Playwright 1.65.1 browsers (Chromium 1255, Firefox 1572, WebKit 2388).
Everything was done in a scratch directory outside the repositories, with packages installed without their install scripts; the corpus and measuring scripts named below were kept there.

- `pkgs\`: the candidates, installed with `npm install --ignore-scripts` (untrusted; nothing was run from inside it)
- `tools\`: esbuild 0.25 and playwright-core 1.65.1 (also `--ignore-scripts`)
- `scripts\`: every script used. Paths are passed as arguments, and each adapter is the minimal real integration with our data model
- `out\`: the bundles, the JSON results (`<engine>.json`, `hostile\*.json`, `browser-csp.jsonl`) and `tables.md`

Constraints read from this repository:
- `FRONTEND_TECH_STACK.md` §2.1, §3.12, §8.1 D
- `build-tools\csp.ts`, which is the §8.2 policy as built: `script-src 'self'` plus hashes, **no `'unsafe-eval'` and no `'wasm-unsafe-eval'`**, `require-trusted-types-for 'script'` and `trusted-types eulen`

The data model comes from `src\features\writer\sheet.ts`: a sparse `A1` map, formulas stored without `=`, at most 50,000 cells a tab, and **at most 1,000 characters a formula** (`SHEET_LIMITS.formula`, enforced by the backend).

## 1. Summary table

The corpus has 78 formulas with Excel's known results (§3). "Brotli" is the minified ESM bundle of the adapter: the engine plus our data-model glue, with brotli at quality 11 (§5).

| Candidate (version) | Licence (package / repo / runtime deps) | Last release · commits in last 12 mo · issues | Cross-sheet + ranges | Corpus | eval/Function at run time under prod CSP | Hostile input | Brotli added | 50k cells: first eval · one edit | Sync | Model |
|---|---|---|---|---|---|---|---|---|---|---|
| **fast-formula-parser** 1.0.19 | MIT / MIT / chevrotain 7 Apache-2.0, jstat MIT, bessel Apache-2.0, bahttext MIT | 2020-11-26 · 0 · 1 new, 0 answered | yes | **66/78 (85%)** | none observed; bundle *contains* `eval(` and `new Function` (chevrotain dead code) | OOM crash on `LEN(REPT("x",1e8))`; not re-entrant | **77.3 KB** | 4.9 s · 0.9 s (host-driven) | yes | callback |
| **hot-formula-parser** 4.0.0 | MIT / MIT (repo **archived**, deprecated for HyperFormula) / @handsontable/formulajs MIT | 2021-01-11 · 0 · repo archived | **no sheet references** | **43/78 (55%)** | none | 10,000-deep nesting takes 10 s | 44.1 KB | 7.4 s · 0.3 s | yes | callback |
| **@fortune-sheet/formula-parser** 0.2.13 | MIT / MIT / formulajs 2.9 MIT | 2024-07-21; package dir last touched 2025-02 · 0 · 8 new, 1 answered | yes | **53/78 (68%)** | none | 10,000-deep nesting takes 11 s | 44.6 KB | 7.5 s · 0.3 s | yes | callback |
| **@lofcz/tinysheet-formula-parser** 3.1.4 | MIT (package LICENSE, Handsoncode copyright) / no root LICENSE in repo / chevrotain 11 Apache-2.0, lodash-es MIT, formulajs 4.6.0 MIT, jstat MIT, bessel Apache-2.0, tiny-emitter MIT | 2026-12-04 · 444 (one author) · 0 issues ever, 0 stars | yes | **78/78** | none (lodash `Function("return this")` fallback never reached) | no hang, no crash, no pollution | **117.1 KB** ✗ | 0.96 s · 0.27 s (host-driven) | yes | callback |
| **xlsx-calc** 0.9.2 | MIT in package.json only (**no LICENSE file** in package or repo) / no runtime deps | 2024-08-16 · 0 · 1 new, 0 answered | yes | **53/78 (68%)**, many silent wrong answers | none, but **function names resolve through `Object.prototype`** (`constructor(…)`, `toString()` and `hasOwnProperty(…)` are callable) | no hang | 8.9 KB | 0.3 s · 0.3 s (whole workbook every time) | yes | own (SheetJS shape) |
| **@formulajs/formulajs** 4.6.1 | MIT / MIT (GitHub: NOASSERTION) / jstat MIT, bessel Apache-2.0 | 2026-07-28 · 22 · 16 new, 10 answered | n/a (functions only) | 24/25 function checks | none | n/a | 22.7 KB (the 24 study functions), 38.2 KB (all) | n/a | yes | none |
| **@univerjs/engine-formula** 1.6.3 | Apache-2.0 / Apache-2.0 / core Apache-2.0, rxjs Apache-2.0, decimal.js MIT, ot-json1 ISC, redi MIT, … | 2026-12-05 · 1,482 · 350 new, active | yes | **78/78** | none found (the browser run did not finish; see §4) | stack-overflow **process crash** at 10,000-deep nesting (fine at the 1,000-char bound); a cycle silently gives 0 | **281.0 KB** ✗ | 2.2 s · 2.3 s | **no** (async command bus) | own workbook |
| **@ironcalc/wasm** 0.9.1 | MIT OR Apache-2.0 / Apache-2.0 / none (Rust deps in THIRD-PARTY-NOTICES) | 2026-10-21 · 1,663 · 418 new, active | yes | **77/78 (99%)** | **WASM refused by the prod CSP** in all 3 browsers; needs `'wasm-unsafe-eval'` | **a storable 996-char formula (`ABS(` ×199) traps the WASM module, and every later call fails** | 6.0 KB JS **+ 529.6 KB .wasm** ✗ | 0.57 s · 0.07 s | yes (after async init) | own workbook |
| **formualizer** 0.17.0 | MIT OR Apache-2.0 / Apache-2.0 / none | 2026-12-10 (weekly) · 2,297 · 249 new | yes | **77/78 (99%)** | WASM; same CSP block expected (not run in a browser) | no hang, no crash | 10.9 KB JS **+ 2,889.8 KB .wasm** ✗ | 1.4 s · 0.07 s | yes (after async init) | own workbook |

Excluded on licence (installed only to read the licence):

| Package | Licence finding |
|---|---|
| `@rowsncolumns/fast-formula-parser` | Declares MIT, but its runtime dependencies `@rowsncolumns/dag` and `@rowsncolumns/utils` are under the "Rows n' Columns Commercial License Agreement" ("The Software is **not** open source") |
| `@rowsncolumns/calculator`, `@grid-is/spreadsheet-engine`, `@sheetxl/sdk` | "SEE LICENSE IN" |
| `@jspreadsheet/formula-pro` | No licence |
| `@mescius/*`, `@syncfusion/*`, `@univerjs-pro/*` | Commercial |
| `hyperformula` | GPL or commercial, excluded by the brief |

Found and not evaluated in depth:

| Package | Why not |
|---|---|
| `@open-spreadsheet/engine` 0.1.0 | One release, 2026-11-15 |
| `sheetengine` 0.4.0 | All releases on one day, 2026-05 |
| `@xsanisty/calxjs` 3.0.1 | One release in 12 months, and it bundles formulajs plus chevrotain like tinysheet |
| `@leankylin-sheet/formula-parser` | Fortune fork, no repository URL |
| `@bilig/headless` | WASM kernel, Node-oriented |
| `@borgar/fx` | Tokenizer/parser only, no evaluator |

None of these fixes the size or semantics gaps below.

## 2. The bar, candidate by candidate

| Bar | ffp | hot | fortune | tinysheet | xlsx-calc | univer | ironcalc | formualizer |
|---|---|---|---|---|---|---|---|---|
| Permissive licence | ✓ | ✓ | ✓ | ✓ (weak provenance) | ? (no licence text) | ✓ | ✓ | ✓ |
| Maintained (≤ 12 mo) | ✗ | ✗ (archived) | ✗ | ✓ (one person) | ✗ | ✓ | ✓ | ✓ |
| Cross-sheet + ranges | ✓ | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| ≥ ~90% corpus, no silent wrongs on common cases | ✗ | ✗ | ✗ | ✓ | ✗ | ✓ | ✓ | ✓ |
| No eval/Function; no hang or pollution | ✗ (eval in bundle; OOM) | ~ | ~ | ✓ | ✗ (prototype lookup) | ✗ (crash) | ✗ (CSP; WASM trap bricks engine) | ✗ (CSP) |
| ≤ ~100 KB brotli | ✓ | ✓ | ✓ | **✗ (117 KB)** | ✓ | ✗ | ✗ | ✗ |
| Synchronous on our sparse model | ✓ (host-built) | ✓ | ✓ | ✓ (host-built) | ✓ (whole book) | ✗ | ✓ | ✓ |

**No candidate meets every part of the bar.** §8 gives the recommendation.

## 3. Correctness corpus

Source: `scripts\corpus.mjs`. The data tabs are:

| Tab | Cells |
|---|---|
| `Sheet1` | A1:A3 = 1, 2, 3; B1 = 10; B2 = "abc"; B3 = TRUE; B4 = 20; C1 = "Hello"; C2 = "World"; D1:D8 = 2, 4, 4, 4, 5, 5, 7, 9; E1:F3 = a fruit lookup table; G1 = text "5" |
| `Sheet 2` | A1 = 100, B2 = 7 |
| `Data` | B2:B9 = 1..8 |
| `ورقة ١` | A1 = 42 |

Each test formula is put in `Sheet1!Z<n>` and read back. Results are compared by type and value: numbers to a 1e-9 relative tolerance, and errors by code.

How results were obtained:
- **Run:** `node scripts\run-corpus.mjs out\<engine>.node.mjs out\<engine>.json [wasm]`.
- **Browsers:** the same corpus ran in Chromium, Firefox and WebKit under the production CSP (`out\browser-csp.jsonl`), with identical pass counts.
- **TODAY:** IronCalc's `TODAY()` shows a date-formatted serial, as Excel does, and is counted correct. Engines that return a JavaScript `Date` are not counted correct, because date arithmetic on such a value is wrong. Formualizer's `Date` is a typed date, so its one "failure" is a representation choice, not a wrong number.
- **Callback engines** (ffp, hot, fortune, tinysheet) need a host to give them cell values. `scripts\adapters\host.mjs` is the host the integration would need: a memo, cycle detection, and clamping ranges to the used extent. Their circular results (#REF!) come from that host, not from the engine.

The full table (✓ = matches Excel; otherwise what the engine gave), followed by the Arabic table (raw / normalised) and the circular and incremental results:

| # | Group | Formula | Excel | ffp | hot | fortune | tinysheet | xlsx-calc | univer | ironcalc | formualizer |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | references | `=SUM(A1:B3)` | 16 | ✓ | ✓ | ✓ | ✓ | ✗ 17 | ✓ | ✓ | ✓ |
| 2 | references | `='Sheet 2'!A1` | 100 | ✓ | ✗ #ERROR! | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 3 | references | `=SUM(Data!B2:B9)` | 36 | ✓ | ✗ #ERROR! | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 4 | references | `='ورقة ١'!A1` | 42 | ✓ | ✗ #ERROR! | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 5 | references | `=$A$1+A$2+$A3` | 6 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 6 | references | `='Sheet 2'!A1+Sheet1!A1` | 101 | ✓ | ✗ #ERROR! | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 7 | references | `=SUM('Sheet 2'!A1:B2)` | 107 | ✓ | ✗ #ERROR! | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 8 | references | `=Data!$B$9*2` | 16 | ✓ | ✗ #ERROR! | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 9 | functions | `=SUM(1,2,3)` | 6 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 10 | functions | `=AVERAGE(A1:A3)` | 2 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 11 | functions | `=MIN(D1:D8)` | 2 | ✗ #NAME? | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 12 | functions | `=MAX(D1:D8)` | 9 | ✗ #NAME? | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 13 | functions | `=COUNT(A1:B4)` | 5 | ✓ | ✓ | ✓ | ✓ | ✗ (not computed) | ✓ | ✓ | ✓ |
| 14 | functions | `=COUNTA(A1:B4)` | 7 | ✗ #NAME? | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 15 | functions | `=IF(A1>0,"yes","no")` | "yes" | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 16 | functions | `=AND(TRUE,A1=1)` | true | ✓ | ✓ | ✗ #NAME? | ✓ | ✓ | ✓ | ✓ | ✓ |
| 17 | functions | `=OR(FALSE,A2=3)` | false | ✓ | ✓ | ✗ #NAME? | ✓ | ✓ | ✓ | ✓ | ✓ |
| 18 | functions | `=ROUND(2.345,2)` | 2.35 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 19 | functions | `=ROUND(-2.5,0)` | -3 | ✓ | ✗ -2 | ✗ -2 | ✓ | ✗ -2 | ✓ | ✓ | ✓ |
| 20 | functions | `=ABS(-5)` | 5 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 21 | functions | `=SQRT(16)` | 4 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 22 | functions | `=SQRT(-1)` | #NUM! | ✓ | ✓ | ✓ | ✓ | ✗ null | ✓ | ✓ | ✓ |
| 23 | functions | `=POWER(2,10)` | 1024 | ✓ | ✓ | ✓ | ✓ | ✗ (not computed) | ✓ | ✓ | ✓ |
| 24 | functions | `=VLOOKUP("banana",E1:F3,2,FALSE)` | 0.25 | ✓ | ✗ #NAME? | ✗ #NAME? | ✓ | ✓ | ✓ | ✓ | ✓ |
| 25 | functions | `=VLOOKUP("kiwi",E1:F3,2,FALSE)` | #N/A | ✓ | ✗ #NAME? | ✗ #NAME? | ✓ | ✓ | ✓ | ✓ | ✓ |
| 26 | functions | `=INDEX(E1:F3,3,2)` | 3 | ✓ | ✗ #NAME? | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 27 | functions | `=MATCH("cherry",E1:E3,0)` | 3 | ✗ #NAME? | ✗ #ERROR! | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 28 | functions | `=SUMIF(D1:D8,">4")` | 26 | ✓ | ✓ | ✓ | ✓ | ✗ 0 | ✓ | ✓ | ✓ |
| 29 | functions | `=COUNTIF(D1:D8,4)` | 3 | ✓ | ✓ | ✓ | ✓ | ✗ (not computed) | ✓ | ✓ | ✓ |
| 30 | functions | `=STDEV(D1:D8)` | 2.1380899353 | ✗ #NAME? | ✗ #NAME? | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 31 | functions | `=MEDIAN(D1:D8)` | 4.5 | ✗ #NAME? | ✓ | ✓ | ✓ | ✗ (not computed) | ✓ | ✓ | ✓ |
| 32 | functions | `=CONCAT(C1," ",C2)` | "Hello World" | ✓ | ✗ #NAME? | ✓ | ✓ | ✗ (not computed) | ✓ | ✓ | ✓ |
| 33 | functions | `=LEN(C1)` | 5 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 34 | functions | `=TODAY()` | 46367 | ✓ | ✗ "Fri Dec 11 2026 07:09:49 GMT+0300 (GMT+03:00)" | ✗ "Fri Dec 11 2026 00:00:00 GMT+0300 (GMT+03:00)" | ✓ | ✗ "Fri Dec 11 2026 00:00:00 GMT+0300 (GMT+03:00)" | ✓ | ✓ | ✗ "Fri Dec 11 2026 03:00:00 GMT+0300 (GMT+03:00)" |
| 35 | functions | `=IFERROR(1/0,"x")` | "x" | ✓ | ✗ #DIV/0! | ✗ "DIV/0" | ✓ | ✓ | ✓ | ✓ | ✓ |
| 36 | precedence | `=-2^2` | 4 | ✓ | ✗ -4 | ✗ -4 | ✓ | ✗ -4 | ✓ | ✓ | ✓ |
| 37 | precedence | `=-A2^2` | 4 | ✓ | ✗ -4 | ✗ -4 | ✓ | ✗ -4 | ✓ | ✓ | ✓ |
| 38 | precedence | `=2-3^2` | -7 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 39 | precedence | `=1+2*3` | 7 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 40 | precedence | `=2^3^2` | 64 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 41 | percent | `=50%` | 0.5 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 42 | percent | `=A2*10%` | 0.2 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 43 | percent | `=200%*3` | 6 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 44 | empty cells | `=C5+1` | 1 | ✓ | ✗ #VALUE! | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 45 | empty cells | `=C5*2` | 0 | ✓ | ✗ #VALUE! | ✗ #VALUE! | ✓ | ✓ | ✓ | ✓ | ✓ |
| 46 | empty cells | `=A1+Z99` | 1 | ✓ | ✗ #VALUE! | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 47 | empty cells | `=C5=0` | true | ✓ | ✗ false | ✗ false | ✓ | ✓ | ✓ | ✓ | ✓ |
| 48 | empty cells | `=C5=""` | true | ✗ false | ✗ false | ✗ false | ✓ | ✓ | ✓ | ✓ | ✓ |
| 49 | empty cells | `=IF(C5,"t","f")` | "f" | ✗ "t" | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 50 | text in SUM | `=SUM(A1,B2)` | 1 | ✓ | ✓ | ✓ | ✓ | ✗ null | ✓ | ✓ | ✓ |
| 51 | text in SUM | `=SUM(B1:B4)` | 30 | ✓ | ✓ | ✓ | ✓ | ✗ 31 | ✓ | ✓ | ✓ |
| 52 | text in SUM | `=SUM(1,"2")` | 3 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 53 | errors | `=1/0` | #DIV/0! | ✓ | ✓ | ✗ "DIV/0" | ✓ | ✓ | ✓ | ✓ | ✓ |
| 54 | errors | `=AVERAGE(C5:C6)` | #DIV/0! | ✗ #VALUE! | ✗ #NUM! | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 55 | errors | `=INDEX(A1:A3,5)` | #REF! | ✓ | ✗ #NAME? | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 56 | errors | `=NOSUCHFUNC(1)` | #NAME? | ✓ | ✓ | ✓ | ✓ | ✗ (not computed) | ✓ | ✓ | ✓ |
| 57 | errors | `=undefinedname+1` | #NAME? | ✓ | ✓ | ✓ | ✓ | ✗ (not computed) | ✓ | ✓ | ✓ |
| 58 | errors | `="abc"+1` | #VALUE! | ✓ | ✓ | ✓ | ✓ | ✗ null | ✓ | ✓ | ✓ |
| 59 | errors | `=B2*2` | #VALUE! | ✓ | ✓ | ✓ | ✓ | ✗ null | ✓ | ✓ | ✓ |
| 60 | errors | `=G1*2` | 10 | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 61 | errors | `=(1/0)+1` | #DIV/0! | ✓ | ✓ | ✗ #VALUE! | ✓ | ✓ | ✓ | ✓ | ✓ |
| 62 | errors | `=ISERROR(B2*1)` | true | ✓ | ✗ #VALUE! | ✗ #VALUE! | ✓ | ✗ false | ✓ | ✓ | ✓ |
| 63 | booleans | `=TRUE+1` | 2 | ✓ | ✗ #VALUE! | ✗ #NAME? | ✓ | ✓ | ✓ | ✓ | ✓ |
| 64 | booleans | `=TRUE*5` | 5 | ✓ | ✗ #VALUE! | ✗ #NAME? | ✓ | ✓ | ✓ | ✓ | ✓ |
| 65 | booleans | `=B3+1` | 2 | ✓ | ✗ #VALUE! | ✗ #VALUE! | ✓ | ✓ | ✓ | ✓ | ✓ |
| 66 | booleans | `=SUM(TRUE,1)` | 2 | ✓ | ✗ 1 | ✗ #NAME? | ✓ | ✓ | ✓ | ✓ | ✓ |
| 67 | booleans | `=SUM(B3,1)` | 1 | ✓ | ✓ | ✓ | ✓ | ✗ 2 | ✓ | ✓ | ✓ |
| 68 | concatenation | `="a"&"b"` | "ab" | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 69 | concatenation | `=A1&"x"` | "1x" | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 70 | concatenation | `=1&2` | "12" | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 71 | concatenation | `=TRUE&""` | "TRUE" | ✓ | ✗ "true" | ✗ #NAME? | ✓ | ✗ "1" | ✓ | ✓ | ✓ |
| 72 | concatenation | `=0.1+0.2&""` | "0.3" | ✗ "0.30000000000000004" | ✗ 0.3 | ✗ 0.3 | ✓ | ✗ "0.30000000000000004" | ✓ | ✗ "0.30000000000000004" | ✓ |
| 73 | comparison | `="a"<"b"` | true | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 74 | comparison | `="A"="a"` | true | ✗ false | ✗ false | ✗ false | ✓ | ✓ | ✓ | ✓ | ✓ |
| 75 | comparison | `=1<"a"` | true | ✓ | ✗ false | ✗ false | ✓ | ✗ false | ✓ | ✓ | ✓ |
| 76 | comparison | `="1"=1` | false | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| 77 | comparison | `=TRUE>1` | true | ✓ | ✗ false | ✗ #NAME? | ✓ | ✗ false | ✓ | ✓ | ✓ |
| 78 | comparison | `=0.1+0.2=0.3` | true | ✗ false | ✗ false | ✗ false | ✓ | ✗ false | ✓ | ✓ | ✓ |
| | | **Passed** | | **66/78** | **43/78** | **53/78** | **78/78** | **53/78** | **78/78** | **77/78** | **77/78** |

#### Arabic input (raw / after normalisation, see §6)

| Formula | Normalised | Excel | ffp | hot | fortune | tinysheet | xlsx-calc | univer | ironcalc | formualizer |
|---|---|---|---|---|---|---|---|---|---|---|
| `=٣+٢` | `=3+2` | 5 | ✗ #ERROR! / ✓ | ✗ #ERROR! / ✓ | ✗ #ERROR! / ✓ | ✗ #ERROR! / ✓ | ✗ (not computed) / ✓ | ✗ #NAME? / ✓ | ✗ #ERROR! / ✓ | ✗ #NAME? / ✓ |
| `=SUM(A1:A3)*٢` | `=SUM(A1:A3)*2` | 12 | ✗ #ERROR! / ✓ | ✗ #ERROR! / ✓ | ✗ #ERROR! / ✓ | ✗ #ERROR! / ✓ | ✗ (not computed) / ✓ | ✗ #NAME? / ✓ | ✗ #ERROR! / ✓ | ✗ #NAME? / ✓ |
| `=١٫٥*٢` | `=1.5*2` | 3 | ✗ #ERROR! / ✓ | ✗ #ERROR! / ✓ | ✗ #ERROR! / ✓ | ✗ #ERROR! / ✓ | ✗ (not computed) / ✓ | ✗ #NAME? / ✓ | ✗ #ERROR! / ✓ | ✗ #NAME? / ✓ |
| `=SUM(1،2)` | `=SUM(1,2)` | 3 | ✗ #ERROR! / ✓ | ✗ #ERROR! / ✓ | ✗ #ERROR! / ✓ | ✗ #ERROR! / ✓ | ✗ null / ✓ | ✗ #NAME? / ✓ | ✗ #ERROR! / ✓ | ✗ #NAME? / ✓ |
| `=۳+۲` | `=3+2` | 5 | ✗ #ERROR! / ✓ | ✗ #ERROR! / ✓ | ✗ #ERROR! / ✓ | ✗ #ERROR! / ✓ | ✗ (not computed) / ✓ | ✗ #NAME? / ✓ | ✗ #ERROR! / ✓ | ✗ #NAME? / ✓ |
| `='ورقة ١'!A1+١` | `='ورقة ١'!A1+1` | 43 | ✗ #ERROR! / ✓ | ✗ #ERROR! / ✗ #ERROR! | ✗ #ERROR! / ✓ | ✗ #ERROR! / ✓ | ✗ (not computed) / ✓ | ✗ #NAME? / ✓ | ✗ #ERROR! / ✓ | ✗ #NAME? / ✓ |
| `=LEN("١٢٣")&"|"&"٣"` | `=LEN("١٢٣")&"|"&"٣"` | "3|٣" | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ |

#### Circular and incremental results, raw (`out\<engine>.json`)

```
fast-formula-parser {"A1":{"t":"e","v":"#REF!"},"A2":{"t":"e","v":"#REF!"},"B1":{"t":"e","v":"#REF!"},"C1":{"t":"e","v":"#REF!"}} incremental {"before":{"t":"n","v":16},"after":{"t":"n","v":116},"pass":true,"ms":0.17710000000001003}
hot-formula-parser {"A1":{"t":"e","v":"#REF!"},"A2":{"t":"e","v":"#REF!"},"B1":{"t":"e","v":"#REF!"},"C1":{"t":"e","v":"#REF!"}} incremental {"before":{"t":"n","v":16},"after":{"t":"n","v":116},"pass":true,"ms":0.17420000000001323}
fortune {"A1":{"t":"e","v":"#REF!"},"A2":{"t":"e","v":"#REF!"},"B1":{"t":"e","v":"#REF!"},"C1":{"t":"e","v":"#REF!"}} incremental {"before":{"t":"n","v":16},"after":{"t":"n","v":116},"pass":true,"ms":0.15840000000000032}
tinysheet {"A1":{"t":"e","v":"#REF!"},"A2":{"t":"e","v":"#REF!"},"B1":{"t":"e","v":"#REF!"},"C1":{"t":"e","v":"#REF!"}} incremental {"before":{"t":"n","v":16},"after":{"t":"n","v":116},"pass":true,"ms":0.1296000000000106}
xlsx-calc {"A1":{"t":"e","v":"(not computed)"},"A2":{"t":"e","v":"(not computed)"},"B1":{"t":"e","v":"(not computed)"},"C1":{"t":"e","v":"(not computed)"}} incremental {"before":{"t":"n","v":17},"after":{"t":"n","v":117},"pass":false,"ms":1.4322000000000017}
univer {"A1":{"t":"n","v":0},"A2":{"t":"n","v":0},"B1":{"t":"n","v":0},"C1":{"t":"n","v":5}} incremental {"before":{"t":"n","v":16},"after":{"t":"n","v":116},"pass":true,"ms":25.53299999999996}
ironcalc {"A1":{"t":"e","v":"#CIRC!"},"A2":{"t":"e","v":"#CIRC!"},"B1":{"t":"e","v":"#CIRC!"},"C1":{"t":"e","v":"#CIRC!"}} incremental {"before":{"t":"n","v":16},"after":{"t":"n","v":116},"pass":true,"ms":0.3867000000000047}
formualizer {"A1":{"t":"e","v":"#CIRC!"},"A2":{"t":"e","v":"#CIRC!"},"B1":{"t":"e","v":"#CIRC!"},"C1":{"t":"e","v":"#CIRC!"}} incremental {"before":{"t":"n","v":16},"after":{"t":"n","v":116},"pass":true,"ms":2.1865999999999985}
```

### Failures that are silent wrong answers (a plausible value, not an error)

| Engine | Silent wrong answers |
|---|---|
| fast-formula-parser | `=C5=""` → FALSE; `=IF(C5,…)` takes the TRUE branch for an empty cell; `="A"="a"` → FALSE (case-sensitive); `=0.1+0.2&""` → "0.30000000000000004"; `=0.1+0.2=0.3` → FALSE. It also lacks **MIN, MAX, COUNTA, MATCH, STDEV and MEDIAN** (#NAME?), even though its README lists them. |
| hot-formula-parser | `=-2^2` → -4; `=ROUND(-2.5,0)` → -2; `=TRUE&""` → "true"; `=SUM(TRUE,1)` → 1; text and number ordering wrong; `="A"="a"` → FALSE. |
| fortune | `=-2^2` → -4; `=ROUND(-2.5,0)` → -2; `=1/0` gives the **text** "DIV/0"; `=IFERROR(1/0,"x")` → "DIV/0"; empty-cell comparisons wrong. |
| xlsx-calc | `=SUM(A1:B3)` → 17 (counts a TRUE in a range); `=SUM(B1:B4)` → 31; `=SUMIF(…,">4")` → 0; `="abc"+1`, `=B2*2` and `=SQRT(-1)` → empty instead of an error; `=ISERROR(B2*1)` → FALSE; `=TRUE&""` → "1"; `=-2^2` → -4. |
| ironcalc | `=0.1+0.2&""` → "0.30000000000000004" (Excel gives "0.3"). |
| tinysheet, univer, formualizer | None. |

### Circular references (`A1=A2+1`, `A2=A1+1`, `B1=B1`, `C1=A1+5`)

None of the engines hung. What each one shows:

| Engine | Result |
|---|---|
| IronCalc, Formualizer | `#CIRC!` on every cell in the cycle and on the dependant |
| Univer | 0 (Excel's displayed value), with nothing in the result telling the UI there is a cycle |
| Callback engines | Whatever the host returns: no detection at all without the host |
| xlsx-calc | Throws internally ("Circular ref") and leaves the cells uncomputed |

## 4. Security

### 4.1 Static: source and built bundle

`grep` over the minified bundle of each adapter (`out\*.browser.mjs`), matching `eval(`, `new Function`, a bare `Function(`, `setTimeout` with a string, and `import(`:

| Engine | Finding |
|---|---|
| fast-formula-parser | `eval(toBecomeFast)` (chevrotain 7 `toFastProperties`, dead code after a `return`) and `new Function("tokenVocabulary","config","chevrotain",…)` (chevrotain `generateParserFactory`, never called by the parser). Both ship in the bundle. |
| tinysheet, univer | `Function("return this")()`: lodash-es's global lookup, evaluated only when neither `global` nor `self` exists. That is never the case in a browser. |
| fortune, hot, xlsx-calc, formulajs | No hits. The `new Function` hits in `node_modules\…\formulajs\dist\formula.js` and `jstat\dist` are UMD builds that the bundler does not take. |
| IronCalc | No eval. `WebAssembly.instantiate(Streaming)` and one `fetch` of its own `.wasm`. |
| formualizer | `dist\worker.js` has `new Function('return (' + src + ')')` behind `registerFunctionFromSource`, off unless `allowFunctionFromSource`. |

No candidate has a string `setTimeout`.

### 4.2 Dynamic: the real policy in three browsers

Script: `node scripts\browser-csp.mjs <playwright-core> <scripts> <out> <engines…>`. No server was started: Playwright's routing serves the page with the policy from `build-tools\csp.ts`.

In every page, the probes `(0,eval)("1")` and `div.innerHTML = …` were blocked (EvalError and TypeError respectively), which proves the policy was enforced. Results:

| Engine | Chromium | Firefox | WebKit |
|---|---|---|---|
| ffp, hot, fortune, tinysheet, xlsx-calc | No violations beyond the two probes; corpus identical to Node | Same | Same |
| IronCalc, production CSP | `CompileError: WebAssembly.instantiateStreaming()`, violation `script-src wasm-eval` | `call to WebAssembly.instantiateStreaming() blocked by CSP` | `Refused to create a WebAssembly object because 'unsafe-eval' or 'wasm-unsafe-eval' …` |
| IronCalc, with `'wasm-unsafe-eval'` | 77/78 | 77/78 | 77/78 |
| Univer | My headless harness did not finish (60 s timeout) | Same | Same |

IronCalc needs a CSP change, and that change is a §8.2 stack decision. Formualizer was not run in a browser: its package imports the `.wasm` as an ES module, which needs a bundler plugin, and it is 2.9 MB anyway. It needs the same `'wasm-unsafe-eval'`.

The Univer timeout happens equally **with no CSP at all** (re-run with `CSP_OFF=1`), so it is not a policy violation. The same bundle completes 78/78 in Node. It was not pursued, because Univer fails the size bar by 2.8× and is asynchronous.

### 4.3 Hostile inputs

Script: `node scripts\hostile.mjs <bundle> <out> [wasm]`. Each case runs in its own process with a 30 s limit, a 2 GB heap and `Object.prototype` compared before and after. Results are in `out\hostile\*.log`.

**Prototype pollution:** none in any engine. The cases were names and calls of `__proto__`, `constructor`, `toString` and `hasOwnProperty`; cell text `__proto__`; tabs named `__proto__` and `constructor`; and a `VLOOKUP` of `"__proto__"`.

| Case | ffp | hot | fortune | tinysheet | xlsx-calc | univer | ironcalc | formualizer |
|---|---|---|---|---|---|---|---|---|
| `((…1…))` ×10,000 | #ERROR! 24 ms | 1 in 1.5 s | 1 in 1.6 s | #ERROR! 52 ms | uncomputed | 1 | **WASM trap** | #ERROR! |
| `ABS(` ×10,000 | #ERROR! | 1 in **10.2 s** | 1 in **11.1 s** | #ERROR! | uncomputed | **process crash** (stack) | **WASM trap** | #ERROR! |
| `-` ×10,000 then `1` | 1 | 1 | 1 | #ERROR! | 1 | **process crash** | throws RangeError | #ERROR! |
| `SUM(A:A)` | 1 | #ERROR! | 0 ✗ | 0 ✗ | 1 (1.4 s) | 1 | 1 | 1 |
| `SUM(A1:XFD1048576)` in B1 (includes itself) | host-clamped | host | host | #REF! | uncomputed | 0 | #CIRC! | #CIRC! |
| `constructor("return 1")` | #NAME? | #NAME? | #NAME? | #NAME? | **"[object Object]"** | #NAME? | #NAME? | #NAME? |
| `toString()` | #NAME? | #NAME? | #NAME? | #NAME? | **"[object Object]"** | #NAME? | #NAME? | #NAME? |
| `LEN(REPT("x",1e8))` | **OOM crash** | 1e8 | 1e8 | #VALUE! | uncomputed | #VALUE! | #VALUE! | #VALUE! |
| `A1=A1+1` | host #REF! | host | host | host | uncomputed | 0 | #CIRC! | #CIRC! |
| 5,000-long chain | #ERROR! (host recursion) | same | same | same | uncomputed | 5000 | 5000 | 5000 |

A formula longer than 1,000 characters cannot be stored (`SHEET_LIMITS.formula`). The realistic test is therefore nesting **at that bound** (`node scripts\depth.mjs`): `(` ×499, `ABS(` ×199, `-` ×999 and `IF(TRUE,` ×99.

| Engine | Result at the bound |
|---|---|
| Univer, hot, fortune, xlsx-calc | Evaluate all four |
| ffp, tinysheet, formualizer | Return #ERROR! for some, gracefully; `1+1` still works afterwards |
| **IronCalc** | **`ABS(` ×199 (996 characters) traps the module ("memory access out of bounds"). Every later call on any new `Model` also fails, and the process later died with an uncaught trap from the FinalizationRegistry.** In isolation `ABS(` ×150 is fine and ×199 traps (`scripts\ironcalc-depth.mjs`). One student's formula would break formulas for the whole session until the WASM is re-instantiated. |

### 4.4 How each engine resolves references

| Engine family | How references are resolved |
|---|---|
| ffp, hot, fortune, tinysheet | **A callback we control** (`onCell`/`onRange`, `callCellValue`/`callRangeValue`). They never see our data except through it, so the host decides range cost and cycle handling. |
| tinysheet, fortune | Pass whole-column references with row index -1, which the host must translate. My host did not, hence their 0 for `SUM(A:A)`. |
| fast-formula-parser | **Not re-entrant**: evaluating a dependency from inside `onRange` corrupted the outer parse (`#ERROR!` after an edit in the 50k test). The host must evaluate in dependency order. |
| xlsx-calc, Univer, IronCalc, Formualizer | Their **own sheet model**, built from our map. |

Only fast-formula-parser among the callback engines ships a dependency extractor (`DepParser`).

## 5. Bundle size

Command, per adapter:

```
node scripts\build.mjs tools\node_modules\esbuild\lib\main.js pkgs\node_modules scripts\adapters\<engine>.mjs out
node scripts\sizes.mjs out\*.browser.mjs <wasm files>
```

`build.mjs` uses esbuild `bundle`, `format:esm`, `platform:browser`, `minify`, target chrome120, firefox121 and safari17, with `NODE_ENV=production`. `sizes.mjs` measures brotli at quality 11.

| Bundle | Raw | gzip | **brotli** |
|---|---|---|---|
| fast-formula-parser + glue | 321.6 KB | 90.6 KB | **77.3 KB** |
| hot-formula-parser + glue | 176.2 KB | 51.5 KB | 44.1 KB |
| fortune + glue | 179.3 KB | 52.1 KB | 44.6 KB |
| tinysheet + glue | 436.9 KB | 138.1 KB | **117.1 KB** |
| xlsx-calc + glue | 27.3 KB | 10.1 KB | 8.9 KB |
| formulajs, 24 study functions | 75.9 KB | 26.0 KB | 22.7 KB |
| formulajs, everything | 139.3 KB | 44.2 KB | 38.2 KB |
| Univer core + engine-formula + glue | 1,631.4 KB | 349.3 KB | **281.0 KB** |
| IronCalc JS glue | 25.8 KB | 6.8 KB | 6.0 KB |
| IronCalc `wasm_bg.wasm` | 2,041.5 KB | 708.3 KB | **529.6 KB** |
| formualizer `formualizer_wasm_bg.wasm` (+ 10.9 KB JS) | 14,149.4 KB | 4,356.0 KB | **2,889.8 KB** |

Composition (`node scripts\breakdown.mjs …`, minified bytes before compression):

| Bundle | Composition |
|---|---|
| tinysheet | Parser 141 KB, chevrotain 87 KB, formulajs 83 KB (all functions are registered, so they cannot be tree-shaken), **lodash-es 51 KB** (pulled in by chevrotain 11), jstat 51 KB |
| fast-formula-parser | chevrotain 7 146 KB, parser 104 KB, jstat 50 KB |

With the Writer at about 144 KB of its 250 KB, tinysheet would bring it to about 261 KB.

## 6. Arabic-Indic digits and the Arabic comma

No engine accepts Arabic-Indic digits (`=٣+٢`, `=SUM(A1:A3)*٢`), Persian digits, `٫` as the decimal mark, or `،` as the argument separator. Each gives #ERROR! or #NAME? (xlsx-calc leaves the cell uncomputed). Excel itself takes Western digits in formulas.

**The normalisation needed** is `normaliseFormula` in `scripts\corpus.mjs`. It maps:
- U+0660–0669 and U+06F0–06F9 to 0–9
- `٫` to `.`
- `،` to `,`

It does this **only outside `"…"` string literals and outside `'…'` quoted sheet names**, with doubled quotes handled. The quoting rule matters:
- `'ورقة ١'!A1+١` must keep the `١` in the tab name and change only the operand.
- `LEN("١٢٣")` must stay 3, with the string unchanged.

`٬` (Arabic thousands separator) is deliberately left alone, because it is ambiguous inside a formula.

With this normalisation applied before evaluation, **every engine gives 7/7** on the Arabic cases. The exception is hot-formula-parser, 6/7, because it has no sheet references. It must be applied only for evaluation; the stored formula stays as written. That is the rule in the backend's `validate_formula`, which validates what is stored. Whether to also normalise on save is a separate product decision.

## 7. Integration fit (criterion 8)

Measured in Node on this machine, with no CPU throttling (`node scripts\perf.mjs <bundle> [wasm]`). The 50,000-cell tab has:
- 25,000 numbers
- 24,990 `A{i}*2+1` formulas
- 10 aggregates over B

| Engine | First full evaluation, all formula cells read | Edit A1, read dependants | Incremental? |
|---|---|---|---|
| IronCalc | 0.57 s | 0.07 s | Yes: its own dependency graph, synchronous `setUserInput` |
| tinysheet | 0.96 s | 0.27 s | Only with a host graph. My host just clears its memo; a real host needs a dependency index |
| formualizer | 1.43 s | 0.07 s | Yes, with an interruptible, yielding recalculation available |
| Univer | 2.2 s | 2.3 s | Not without `@univerjs/sheets` mutations: my minimal set recalculated everything. Asynchronous |
| fast-formula-parser | 4.9 s | 0.9 s | Host-driven; not re-entrant |
| hot, fortune | 7.4–7.5 s | 0.3 s | Host-driven |
| xlsx-calc | 0.32 s | 0.30 s | **No**: whole-workbook recalculation on every edit, and it mutates the workbook object |

At the §8.1 profile (4× CPU slowdown), the callback engines would need the work off the main thread, or chunked, to keep INP within 200 ms on large sheets. A Web Worker is allowed by `worker-src 'self'`.

## 8. Recommendation

**No candidate is adequate as the bar is written.** The three that compute correctly each fail a hard constraint:

1. **IronCalc** (99%, maintained, synchronous, incremental, fast) has three blockers:
   - The production CSP refuses its WASM. It needs `'wasm-unsafe-eval'` in `script-src`, which is a §8.2 change.
   - It weighs 530 KB brotli, about 5× the budget.
   - A formula the backend accepts (`ABS(` ×199, 996 characters) traps the WASM module and leaves the engine unusable for the session. This needs an upstream fix, which `ironcalc/IronCalc` would take as a bug report, or a nesting-depth guard before evaluation.
2. **Univer** (100%) has three blockers:
   - It is asynchronous.
   - It is 281 KB brotli.
   - It crashes on deep nesting beyond the formula bound.
   - Separately, it reports a cycle as a silent 0.
3. **tinysheet** (`@lofcz/tinysheet-formula-parser`, 100%, synchronous, no eval at run time, clean on every hostile input, MIT) has two problems:
   - It is **117 KB brotli**, 17 KB over the ~100 KB allowance. That would take the Writer to about 261 KB of 250.
   - It is effectively a one-person project with no outside users. It has 0 stars and 0 issues, and its repository has no root LICENSE; the package carries the original Handsoncode MIT notice.
   - As a callback engine, it also needs the host layer (§7).

The other candidates fail correctness (ffp 85%, with MIN, MAX, COUNTA, MATCH, STDEV and MEDIAN missing and silent wrong answers) or maintenance (ffp, hot, fortune and xlsx-calc are all dormant, and hot is archived).

### What would make one adequate (founder decisions, in order of my preference)

- **A. tinysheet as its own on-demand chunk.** It would load only when the open spreadsheet contains a formula: until then cells show the formula text as today, and then show computed results.
  - Budget: as an "other chunk" its 117 KB is inside §8.1 D's 120 KB budget, and the Writer's 250 KB is untouched. That is a budget classification only the founders can approve.
  - Governance: pin the exact version, review each upgrade's diff, and accept the single-maintainer risk, or fork it into the organisation.
  - Host layer to build:
    - a dependency index from parsed references
    - evaluation in topological order, iterative rather than recursive (the 5,000-cell chain overflowed a recursive host)
    - `#CIRC!` for cycles
    - translation of whole-column references
    - clamping of ranges to the used extent
    - Arabic normalisation (§6)
    - work in a Worker for large sheets
  - It meets every other part of the bar as measured.
- **B. IronCalc**, if the founders accept both `'wasm-unsafe-eval'` and a ~530 KB on-demand WASM, after the nesting trap is fixed upstream or guarded. It is the strongest engine on correctness and integration, and the weakest on CSP and size.
- **C. A thin in-house parser over formulajs** (22.7 KB brotli for the 24 study functions; they passed 24/25 checks, with TODAY returning a `Date`). This would likely fit the budget, but the parser must add:
  - Excel's grammar: `A1` and `$A$1` references, ranges, quoted and unquoted sheet names, whole columns, numbers, strings with doubled quotes, booleans, error literals
  - operator precedence: unary minus binding tighter than `^`, `^` left-associative, postfix `%`, `&`, and comparisons
  - Excel's coercion: empty cells as 0 or "", numeric text, booleans counted as direct arguments but ignored in references, the number < text < boolean ordering, case-insensitive text comparison, and 15-significant-digit display and comparison
  - error values and their propagation
  - range materialisation
  - the dependency graph, cycle detection and recalculation

  The 78-case corpus in `scripts\corpus.mjs` is a ready acceptance test. Building this is a medium-sized project, not a library adoption, and a `designing-architecture` decision.

I would not adopt fast-formula-parser, hot-formula-parser, fortune or xlsx-calc under any budget.

### Outcome (2026-12-11)

**The founders chose C:** an engine of our own on formulajs (`@formulajs/formulajs` 4.6.1, MIT), with the 78-case corpus as its acceptance test. It is built in `src/features/writer/formulas/` (`31-writer-architecture.md` §17.11, W28–W37):

- **Correctness.** It passes the whole corpus, 78 of 78, with Excel's expected values unchanged (`corpus.test.ts`). It also passes the circular-reference case (all four cells `#CIRC!`), the seven Arabic inputs normalised as they are typed (the "normalised" column above; a stored formula is calculated as exported, W31), and the incremental update (116).
- **Scope of formulajs.** Excel's grammar, coercion, comparison, error propagation, ranges, lookups, conditionals, text and dates are our code. formulajs is called only with clean numbers and text, for percentiles and quartiles (PERCENTILE, QUARTILE), correlation and regression (CORREL, SLOPE, INTERCEPT), combinatorics (FACT, COMBIN, PERMUT), rounding to a multiple (CEILING, FLOOR), ATAN2 and PROPER; the statistics over lists are ours, since formulajs takes them as spread arguments. Its own SUM reads numeric text inside a range as a number, which Excel does not, so no collection is ever left to it.
- **Security.** It is clean on every hostile input of §4.3, the 996-character nesting included (`hostile.test.ts`). The built chunk contains no `eval` or `Function`, so the CSP is unchanged.
- **Size.** 33.3 KB brotli, as its own on-demand chunk (§5's "other chunk" budget of 120 KB). It loads only for a spreadsheet that holds a formula; the Writer's chunk is 145.6 KB of 250.
- **Runs on the main thread, not in a Worker.** At a tab's 50,000-cell limit, with 25,000 running totals, the rows in view take about 240 ms to open and 175 ms per edit in Node; a sheet of shares of a total, about 235 ms and 105 ms. Tests hold both under 1.5 s.
- **Reviewed.** An independent review found false cycles among a running total's cells, formulas that could throw (text built past its limit, a column spread into one call), backtracking wildcards, ranges side by side misaligned, rounding of numbers in exponent form, and statistics' error codes. Each was fixed, with a test of Excel's result (`excel.test.ts`).

## 9. What was not verified

- Timings were taken in Node on a desktop CPU, not in the §8.1 throttled browser profile.
- Univer's browser run did not complete in my harness, for a reason that is not the CSP.
- Formualizer was not run in a browser.
- tinysheet's size could fall if chevrotain dropped lodash-es; I did not test any other chevrotain version.
- Excel's expected values come from documented Excel behaviour, not from a live Excel run.
- `minimumReleaseAge` compliance was not checked for the exact versions that would be pinned. `formualizer@0.17.1` was 1 day old, so 0.17.0 was evaluated.
