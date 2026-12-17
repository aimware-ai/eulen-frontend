import type { MessageId } from "../../lib/i18n/messages";

/**
 * Settings' chapters, in the order the page reads (23-settings-account.md §3): who the student is, how
 * Eulen works for them, how it looks and sounds, what it tells them, and the account itself, with
 * leaving it last. A chapter's place here is its number, in the contents and at its own head; its `id`
 * is its address (`/settings#eulen`).
 */
export const CHAPTERS = [
  { id: "profile", title: "settings.profile.title", note: "settings.chapter.profile.note" },
  { id: "eulen", title: "settings.chapter.eulen", note: "settings.chapter.eulen.note" },
  { id: "look", title: "settings.chapter.look", note: "settings.chapter.look.note" },
  {
    id: "notifications",
    title: "settings.notifications.title",
    note: "settings.chapter.notifications.note",
  },
  { id: "account", title: "settings.account.title", note: "settings.chapter.account.note" },
] as const satisfies readonly { id: string; title: MessageId; note: MessageId }[];

export type ChapterId = (typeof CHAPTERS)[number]["id"];

/** A chapter and its number, counted from one. */
export function chapterOf(id: ChapterId): { number: number; title: MessageId; note: MessageId } {
  const index = CHAPTERS.findIndex((chapter) => chapter.id === id);
  const chapter = CHAPTERS[index];
  if (chapter === undefined) throw new Error(`No chapter named ${id}`);
  return { number: index + 1, title: chapter.title, note: chapter.note };
}
