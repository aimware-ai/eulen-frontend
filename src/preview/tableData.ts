import type { MessageId } from "../lib/i18n/messages";
import { wait } from "./timers";

/**
 * The Data Table's playground content (src/preview only, compiled out of production builds): readings
 * and practice quizzes, named through the catalog's `demo.*` keys so they read in either language, and
 * an async source that stands in for a server so the server-side example has real waits and failures.
 */

export type CourseId = "biology" | "chemistry" | "history" | "literature";
export type KindId = "reading" | "notes" | "slides" | "flashcards";

export const COURSES: readonly CourseId[] = ["biology", "chemistry", "history", "literature"];
export const KINDS: readonly KindId[] = ["reading", "notes", "slides", "flashcards"];

export const COURSE_LABEL: Record<CourseId, MessageId> = {
  biology: "demo.table.course.biology",
  chemistry: "demo.table.course.chemistry",
  history: "demo.table.course.history",
  literature: "demo.table.course.literature",
};

export const KIND_LABEL: Record<KindId, MessageId> = {
  reading: "demo.table.kind.reading",
  notes: "demo.table.kind.notes",
  slides: "demo.table.kind.slides",
  flashcards: "demo.table.kind.flashcards",
};

export interface Reading {
  id: string;
  title: MessageId;
  course: CourseId;
  kind: KindId;
  pages: number;
  /** ISO 8601 date. */
  added: string;
}

export const READINGS: readonly Reading[] = [
  {
    id: "r1",
    title: "demo.table.reading.1",
    course: "biology",
    kind: "reading",
    pages: 24,
    added: "2026-11-02",
  },
  {
    id: "r2",
    title: "demo.table.reading.2",
    course: "biology",
    kind: "notes",
    pages: 6,
    added: "2026-11-05",
  },
  {
    id: "r3",
    title: "demo.table.reading.3",
    course: "biology",
    kind: "slides",
    pages: 38,
    added: "2026-11-09",
  },
  {
    id: "r4",
    title: "demo.table.reading.4",
    course: "biology",
    kind: "flashcards",
    pages: 12,
    added: "2026-11-12",
  },
  {
    id: "r5",
    title: "demo.table.reading.5",
    course: "chemistry",
    kind: "reading",
    pages: 31,
    added: "2026-10-28",
  },
  {
    id: "r6",
    title: "demo.table.reading.6",
    course: "chemistry",
    kind: "slides",
    pages: 44,
    added: "2026-11-03",
  },
  {
    id: "r7",
    title: "demo.table.reading.7",
    course: "chemistry",
    kind: "notes",
    pages: 9,
    added: "2026-11-15",
  },
  {
    id: "r8",
    title: "demo.table.reading.8",
    course: "chemistry",
    kind: "reading",
    pages: 57,
    added: "2026-11-21",
  },
  {
    id: "r9",
    title: "demo.table.reading.9",
    course: "history",
    kind: "reading",
    pages: 42,
    added: "2026-10-30",
  },
  {
    id: "r10",
    title: "demo.table.reading.10",
    course: "history",
    kind: "notes",
    pages: 8,
    added: "2026-11-07",
  },
  {
    id: "r11",
    title: "demo.table.reading.11",
    course: "history",
    kind: "slides",
    pages: 26,
    added: "2026-11-18",
  },
  {
    id: "r12",
    title: "demo.table.reading.12",
    course: "history",
    kind: "flashcards",
    pages: 15,
    added: "2026-11-24",
  },
  {
    id: "r13",
    title: "demo.table.reading.13",
    course: "literature",
    kind: "reading",
    pages: 18,
    added: "2026-11-01",
  },
  {
    id: "r14",
    title: "demo.table.reading.14",
    course: "literature",
    kind: "reading",
    pages: 63,
    added: "2026-11-11",
  },
  {
    id: "r15",
    title: "demo.table.reading.15",
    course: "literature",
    kind: "notes",
    pages: 5,
    added: "2026-11-19",
  },
  {
    id: "r16",
    title: "demo.table.reading.16",
    course: "literature",
    kind: "slides",
    pages: 29,
    added: "2026-11-26",
  },
  {
    id: "r17",
    title: "demo.table.reading.17",
    course: "biology",
    kind: "reading",
    pages: 21,
    added: "2026-11-28",
  },
  {
    id: "r18",
    title: "demo.table.reading.18",
    course: "chemistry",
    kind: "flashcards",
    pages: 11,
    added: "2026-11-30",
  },
];

// ---------- The server-side example's source ----------

export interface Quiz {
  id: string;
  number: number;
  course: CourseId;
  /** A fraction of 1. */
  score: number;
  /** ISO 8601 date. */
  taken: string;
}

/** 57 quizzes, made the same way every time, so every visit (and every test) sees the same pages. */
const QUIZZES: readonly Quiz[] = Array.from({ length: 57 }, (_, index) => {
  const number = index + 1;
  const day = 1 + ((index * 7) % 28);
  const month = 9 + (index % 3);
  return {
    id: `q${number}`,
    number,
    course: COURSES[index % COURSES.length] ?? "biology",
    score: 0.42 + ((index * 37) % 58) / 100,
    taken: `2026-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
  };
});

export interface QuizQuery {
  /** The first sort only, as a server would take it: a column id and whether it runs downward. */
  sort: { id: string; desc: boolean } | undefined;
  search: string;
  pageIndex: number;
  pageSize: number;
}

export interface QuizPage {
  rows: Quiz[];
  rowCount: number;
}

/** How long a request takes, so the wait can be seen. */
export const REQUEST_MS = 700;

/** A quiz's words in the reader's language, so a search matches what is shown. */
export interface QuizText {
  title: (quiz: Quiz) => string;
  course: (course: CourseId) => string;
}

/**
 * Answers one page of quizzes after a short wait, the way a server would: searched (by title and course),
 * sorted and cut to the page. `fail` makes this request fail, so the failure and the retry can be seen.
 */
export async function requestQuizzes(
  query: QuizQuery,
  text: QuizText,
  fail: boolean,
): Promise<QuizPage> {
  await wait(REQUEST_MS);
  if (fail) throw new Error("The playground's source was asked to fail this request.");
  const needle = query.search.trim().toLocaleLowerCase();
  const found =
    needle === ""
      ? [...QUIZZES]
      : QUIZZES.filter((quiz) =>
          `${text.title(quiz)} ${text.course(quiz.course)}`.toLocaleLowerCase().includes(needle),
        );
  const { sort } = query;
  if (sort) {
    const direction = sort.desc ? -1 : 1;
    const collator = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });
    found.sort((a, b) => {
      switch (sort.id) {
        case "course":
          return direction * collator.compare(text.course(a.course), text.course(b.course));
        case "score":
          return direction * (a.score - b.score);
        case "taken":
          return direction * a.taken.localeCompare(b.taken);
        default:
          return direction * (a.number - b.number);
      }
    });
  }
  const start = query.pageIndex * query.pageSize;
  return { rows: found.slice(start, start + query.pageSize), rowCount: found.length };
}
