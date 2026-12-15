/**
 * Writing not yet saved, kept in this tab (`sessionStorage`) until the backend has it
 * (31-writer-architecture.md §7.3): a reload, a dropped connection or a crash of the page loses none of
 * it. Kept in the tab, not on the device, for the reason the composer's drafts are
 * (19-workspace-architecture.md §7): a shared computer keeps none of a student's unsaved writing after
 * the tab is closed or they sign out. Its own module, imported by the drafts' sign-out, so that cleanup
 * costs the first page a few bytes and nothing of the Writer.
 */

const PREFIX = "eulen.writer.unsaved.";

/** The key one account's unsaved writing in one document is kept under. */
export function unsavedKey(userId: string, documentId: string): string {
  return `${PREFIX}${userId}.${documentId}`;
}

/**
 * Forgets unsaved writing in this tab: every account's on sign-out, or (with `keep`) every account's
 * but this one's when an account opens the Writer, so one account's words never reach another.
 */
export function forgetUnsavedWriting(storage: Storage, keep?: string): void {
  for (let index = storage.length - 1; index >= 0; index -= 1) {
    const key = storage.key(index);
    if (key === null || !key.startsWith(PREFIX)) continue;
    if (keep !== undefined && key.startsWith(`${PREFIX}${keep}.`)) continue;
    storage.removeItem(key);
  }
}
