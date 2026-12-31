import { useEffect, useState } from "react";
import { Button } from "../components/button";
import { Textarea } from "../components/textarea";
import type { Citation, CitationMarker } from "../features/conversation";
import { Answer } from "../features/answer";
import { Connection } from "./Connection";
import { RECORDED_ARABIC, RECORDED_ENGLISH } from "./recordedAnswers";
import { Section, Specimen, useT } from "./Specimen";

/*
 * Demo values for the playground only: this file is compiled out of production builds (vite.config.ts).
 */

/**
 * How fast the replay streams (FRONTEND_TECH_STACK.md §8.1 C, "at a recorded real rate"). eulen-backend
 * sends an answer's words in 100 ms batches (`STREAM_BATCH_WINDOW`, `eulen/chat/turn.py`), and its
 * model was measured writing production-length answers at 42.8 tokens a second at the median, 31 to 49
 * across providers (`eval/launch/capacity_sim/REPORT.md`). The replay takes the fastest, 49 tokens a
 * second, at twice the usual four characters a token: 40 characters a batch, more than any measured
 * answer delivers, so a smooth replay here bounds the real thing.
 */
const REPLAY_BATCH_MS = 100;
const REPLAY_BATCH_CHARACTERS = 40;

/** Replays `answer` in batches as a turn's stream delivers it, from the start, on each `run`. */
function useReplay(answer: string, run: number): { text: string; streaming: boolean } {
  const [shown, setShown] = useState({ run: 0, length: answer.length });
  useEffect(() => {
    if (run === 0) return undefined;
    let length = 0;
    const timer = window.setInterval(() => {
      length = Math.min(answer.length, length + REPLAY_BATCH_CHARACTERS);
      setShown({ run, length });
      if (length >= answer.length) window.clearInterval(timer);
    }, REPLAY_BATCH_MS);
    return () => window.clearInterval(timer);
  }, [answer, run]);
  const length = shown.run === run ? shown.length : run === 0 ? answer.length : 0;
  return { text: answer.slice(0, length), streaming: length < answer.length };
}

/** The recorded answer, replayed as it streams, beside a field to type in while it does. */
export function RecordedAnswer() {
  const t = useT();
  const [run, setRun] = useState(0);
  const [typed, setTyped] = useState("");
  const { text, streaming } = useReplay(RECORDED_ENGLISH, run);
  return (
    <div className="pg-answer-stream">
      <div className="pg-answer-controls">
        <Button variant="outline" size="sm" onClick={() => setRun((count) => count + 1)}>
          {t("answer.replay")}
        </Button>
        <Textarea
          label={t("answer.typeWhileStreaming")}
          value={typed}
          onValueChange={setTyped}
          rows={2}
        />
      </div>
      <div data-testid="recorded-answer">
        <Answer content={text} streaming={streaming} />
      </div>
    </div>
  );
}

/** Where the marker that follows `quote` sits in `content`, as the backend reports it. */
function markerAfter(content: string, quote: string, label: string, ids: string[]): CitationMarker {
  const start = content.indexOf(label, content.indexOf(quote) + quote.length);
  if (content.indexOf(quote) === -1 || start === -1) throw new Error(`The sample has no ${label}`);
  return { start, end: start + label.length, citation_ids: ids };
}

/*
 * The recorded English answer's own quotations and the titles of the passages it cited (eulen-backend
 * `eval/gold/v2/answers.jsonl`, `en-025`); its passages 1 and 2 are the same extension document. Where
 * each quotation sits in its passage is not part of the record, so those offsets are the playground's.
 */
const EXTENSION_GUIDE = "Chilling Injury of Grapefruit and its Control";
const PITS = "areas of the peel that collapse and darken to form pits";
const SCALDING = "circular or arched areas of discoloration or scalding";
const FACTORS = "several factors";

const CITED_ANSWER = [
  `Chilling injury shows as "${PITS}" [2], and milder cases as "${SCALDING}" [2].`,
  "",
  `The extension guide says "${FACTORS}" decide whether and how much injury develops [1]–[2].`,
].join("\n");

const CITATIONS: Citation[] = [
  {
    id: "0b8f7d1e-4b1a-4c39-9a51-6d1f6f6f0a01",
    quote: PITS,
    document_title: EXTENSION_GUIDE,
    page: null,
    bbox: null,
    char_start: 0,
    char_end: PITS.length,
    source_retracted: false,
  },
  {
    id: "1c9e8e2f-5c2b-4d4a-8b62-7e2a7a7a1b12",
    quote: SCALDING,
    document_title: EXTENSION_GUIDE,
    page: null,
    bbox: null,
    char_start: 0,
    char_end: SCALDING.length,
    source_retracted: false,
  },
  // A run cites each passage on its own: passage 1, then passage 2, the same guide's two copies.
  {
    id: "2dae9f30-6d3c-4e5b-9c73-8f3b8b8b2c23",
    quote: FACTORS,
    document_title: EXTENSION_GUIDE,
    page: null,
    bbox: null,
    char_start: 0,
    char_end: FACTORS.length,
    source_retracted: false,
  },
  {
    id: "3ebfa041-7e4d-4f6c-8d84-904c9c9c3d34",
    quote: FACTORS,
    document_title: EXTENSION_GUIDE,
    page: null,
    bbox: null,
    char_start: 0,
    char_end: FACTORS.length,
    source_retracted: false,
  },
];

const [PITS_CITED = "", SCALDING_CITED = "", FACTORS_FIRST = "", FACTORS_SECOND = ""] =
  CITATIONS.map((citation) => citation.id);

const MARKERS: CitationMarker[] = [
  markerAfter(CITED_ANSWER, PITS, "[2]", [PITS_CITED]),
  markerAfter(CITED_ANSWER, SCALDING, "[2]", [SCALDING_CITED]),
  markerAfter(CITED_ANSWER, FACTORS, "[1]–[2]", [FACTORS_FIRST, FACTORS_SECOND]),
];

const CODE_AND_FORMULAS = [
  "The quadratic formula gives both roots at once:",
  "",
  "$$x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$$",
  "",
  "In Python, `math.sqrt` takes the square root:",
  "",
  "```python",
  "import math",
  "",
  "def roots(a: float, b: float, c: float) -> tuple[float, float]:",
  '    """Both roots of a·x² + b·x + c, for a real discriminant."""',
  "    d = math.sqrt(b * b - 4 * a * c)  # the discriminant's root",
  "    return (-b + d) / (2 * a), (-b - d) / (2 * a)",
  "```",
  "",
  "A price such as $5 or $10 stays text: only `$$…$$` is a formula.",
].join("\n");

const HOSTILE = [
  "An answer may contain anything a model writes. Each line below arrives as written:",
  "",
  "<script>alert('script')</script>",
  "",
  '<img src="x" onerror="alert(\'onerror\')"> <iframe src="https://example.com"></iframe>',
  "",
  "[a javascript: link](javascript:alert(1)), [a data: link](data:text/html,hi), [a relative link](/settings)",
  "",
  "![a remote picture](https://example.com/pixel.png)",
  "",
  "[a safe link](https://www.example.org) and <mailto:someone@example.org>",
].join("\n");

/** The Arabic answer's diagram block, as the backend judges it: valid, the first and only one. */
const ARABIC_DIAGRAMS = [{ ordinal: 0, format: "mermaid", status: "valid", reason: null }];

export function AnswerSection() {
  return (
    <Section id="answer" title="section.answer.title" lead="section.answer.lead">
      <Specimen title="answer.recorded" caption="answer.recorded.caption" layout="stack">
        <RecordedAnswer />
      </Specimen>
      <Specimen title="answer.arabic" caption="answer.arabic.caption" layout="stack">
        <div data-testid="arabic-answer">
          <Answer content={RECORDED_ARABIC} />
        </div>
      </Specimen>
      <Specimen title="answer.code" caption="answer.code.caption" layout="stack">
        <div data-testid="code-answer">
          <Answer content={CODE_AND_FORMULAS} />
        </div>
      </Specimen>
      <Specimen title="answer.citations" caption="answer.citations.caption" layout="stack">
        <div data-testid="cited-answer">
          <Answer content={CITED_ANSWER} citations={CITATIONS} citationMarkers={MARKERS} />
        </div>
      </Specimen>
      <Specimen title="answer.safety" caption="answer.safety.caption" layout="stack">
        <div data-testid="hostile-answer">
          <Answer content={HOSTILE} />
        </div>
      </Specimen>
      <Specimen title="answer.diagram" caption="answer.diagram.caption" layout="stack">
        <Connection connect="answer.connect">
          <div data-testid="diagram-answer">
            <Answer content={RECORDED_ARABIC} diagrams={ARABIC_DIAGRAMS} />
          </div>
        </Connection>
      </Specimen>
    </Section>
  );
}
