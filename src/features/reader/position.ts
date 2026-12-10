/**
 * Where the student was in each file, on this device (34-reader-architecture.md §5, R6, F4): the page last
 * on screen and when, per account. The student's place is kept on the server (`place.ts`), across
 * devices; this is its fallback while the server cannot be reached, and how a place read offline reaches
 * the server later (the later of the two wins). Only a file's id, a page and a time are kept, never a
 * title or any of its words, and only the most recently read files.
 */

/** How many files' places are kept; the oldest is forgotten first. */
export const KEPT_FILES = 100;

interface Place {
  page: number;
  /** When it was last read here (ms since the epoch), to forget the oldest first. */
  at: number;
}

type Places = Record<string, Place>;

const keyOf = (userId: string) => `eulen.reader.places.${userId}`;

/** Where places wait when storage is refused (a private window): as long as this page lasts. */
const memory = new Map<string, Places>();

function read(userId: string): Places {
  try {
    const raw = window.localStorage.getItem(keyOf(userId));
    if (raw === null) return memory.get(userId) ?? {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return {};
    const places: Places = {};
    for (const [file, value] of Object.entries(parsed)) {
      if (typeof value !== "object" || value === null) continue;
      const pageValue: unknown = Reflect.get(value, "page");
      const atValue: unknown = Reflect.get(value, "at");
      if (
        typeof pageValue === "number" &&
        Number.isInteger(pageValue) &&
        pageValue >= 1 &&
        typeof atValue === "number" &&
        Number.isFinite(atValue)
      ) {
        places[file] = { page: pageValue, at: atValue };
      }
    }
    return places;
  } catch {
    return memory.get(userId) ?? {};
  }
}

function write(userId: string, places: Places): void {
  memory.set(userId, places);
  try {
    window.localStorage.setItem(keyOf(userId), JSON.stringify(places));
  } catch {
    // Kept in memory for this page.
  }
}

/** The page the student was last on in `fileId` on this device, and when, or null when it has none. */
export function lastPlace(userId: string, fileId: string): { page: number; at: number } | null {
  const place = read(userId)[fileId];
  return place === undefined ? null : { page: place.page, at: place.at };
}

/** Keeps `page` as the student's place in `fileId`, forgetting the oldest beyond `KEPT_FILES`. */
export function keepPage(userId: string, fileId: string, page: number, now = Date.now()): void {
  const places = { ...read(userId), [fileId]: { page, at: now } };
  const files = Object.keys(places);
  if (files.length > KEPT_FILES) {
    const oldest = files
      .toSorted((a, b) => (places[a]?.at ?? 0) - (places[b]?.at ?? 0))
      .slice(0, files.length - KEPT_FILES);
    for (const file of oldest) delete places[file];
  }
  write(userId, places);
}
