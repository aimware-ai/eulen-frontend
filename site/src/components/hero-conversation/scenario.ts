/**
 * A conversation the hero plays (docs/design/39-site-hero-and-footer.md §2.1): what the student brings
 * and asks, and what Eulen does and answers, in the shape the app's own components draw. Scenarios are
 * written by the team as faithful simulations of Eulen's real behavior; nothing in them is a real
 * student's conversation.
 */

/** Where a cited passage comes from: the student's attached file, their Library, or the web. */
export type CiteKind = "file" | "library" | "web";

export interface Cite {
  /** The number the answer cites it by: `[n]` in the answer's text. */
  n: number;
  kind: CiteKind;
  title: string;
  /** The page of a file or Library document; none for a web page. */
  page?: number | undefined;
  /** For a web page: the site it is on. */
  site?: string | undefined;
  /** The cited words, as the source says them. */
  quote: string;
}

export interface ScenarioFile {
  name: string;
  /** In bytes. */
  size: number;
}

/** A source the message is narrowed to, as the composer shows it. */
export interface ScenarioScope {
  label: string;
  kind: "library_item" | "course_context";
}

/** What the status line says before the answer's first word. */
export type StatusPhase = "files" | "sources";

interface Base {
  id: string;
  question: string;
  files?: readonly ScenarioFile[] | undefined;
  scopes?: readonly ScenarioScope[] | undefined;
  citations: readonly Cite[];
}

/** An ordinary turn: Eulen reads, searches, and answers with its sources. */
export interface ChatScenario extends Base {
  mode: "chat";
  status: readonly StatusPhase[];
  answer: string;
}

/** A Deep Research run: the steps as the backend streams them (eulen-backend #195), then the report. */
export interface ResearchScenario extends Base {
  mode: "research";
  steps: readonly unknown[];
  answer: string;
}

/** A Council session: the steps as the backend streams them (eulen-backend #198), then its answer. */
export interface CouncilScenario extends Base {
  mode: "council";
  steps: readonly unknown[];
  answer: string;
}

export type Scenario = ChatScenario | ResearchScenario | CouncilScenario;

/**
 * Where each `[n]` sits in `answer`, as the backend reports a citation's marker: UTF-16 offsets and the
 * citation it points at. Only the markers inside the first `visible` characters are returned, so a
 * streaming answer never carries a marker past its end.
 */
export function citationMarkers(
  answer: string,
  visible = answer.length,
): { start: number; end: number; citation_ids: string[] }[] {
  const markers: { start: number; end: number; citation_ids: string[] }[] = [];
  for (const match of answer.matchAll(/\[(\d+)\]/g)) {
    const start = match.index;
    const end = start + match[0].length;
    if (end > visible) break;
    markers.push({ start, end, citation_ids: [`c${match[1]}`] });
  }
  return markers;
}
