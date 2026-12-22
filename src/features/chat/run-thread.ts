import type { DraftScope } from "../drafts";

/**
 * The conversation a Deep research run or a Council session belongs to, and the course it is about
 * (46-courses.md §4.4). Neither takes sources of its own, but both answer for the course their
 * conversation is filed under: so a course chosen in the composer files the conversation before the run
 * starts, and a new chat's conversation is made under it.
 */

/** What is known of the conversation on screen: its course, and whether this person may file it. */
export interface OpenThread {
  id: string;
  course: string | null;
  /** Their own conversation and not shared: a shared one is not filed under one person's course. */
  own: boolean;
}

/**
 * The course a run started now would be about because it was chosen for this message, or null: none was
 * chosen, or the conversation is already about another course and stays so.
 */
export function courseOfRun(scope: DraftScope | null, open: OpenThread | null): string | null {
  if (scope?.kind !== "course") return null;
  const [{ id }] = scope.items;
  if (open === null || open.course === id) return id;
  return open.own && open.course === null ? id : null;
}

/** A conversation made for a new chat's run that then failed to start: Try again uses it. */
export interface MadeThread {
  made: { id: string; course: string | null } | null;
}

export interface RunThreadSteps {
  createThread: (course: string | null) => Promise<{ id: string }>;
  fileThread: (threadId: string, course: string | null) => Promise<unknown>;
}

/** The conversation the run goes in, filed under `course` (`courseOfRun`) where one was chosen. */
export async function threadForRun(
  state: MadeThread,
  steps: RunThreadSteps,
  open: OpenThread | null,
  course: string | null,
): Promise<string> {
  if (open !== null) {
    if (course !== null && open.course !== course) await steps.fileThread(open.id, course);
    return open.id;
  }
  if (state.made === null) {
    state.made = { id: (await steps.createThread(course)).id, course };
  } else if (state.made.course !== course) {
    await steps.fileThread(state.made.id, course);
    state.made = { ...state.made, course };
  }
  return state.made.id;
}
