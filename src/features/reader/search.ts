import { lazySchema, z } from "../../lib/api/zod";

/**
 * What the reader's address holds (34-reader-architecture.md §4): the page on screen, kept as the student
 * reads so a reload or a shared link opens there, and a citation whose passage to show. A malformed or
 * stale value is dropped, never an error; anything else in the address is left out.
 *
 * A module of its own, holding nothing else, because the reader's routes validate their address with it
 * and route validation is part of the route tree every page loads first.
 */
export interface ReaderSearch {
  /** The page to open at, from 1. */
  page?: number;
  /** A citation of this file whose passage is shown and highlighted. */
  citation?: string;
}

/** No PDF the backend reads has this many pages; a larger number is not a page. */
const MOST_PAGES = 100_000;

const page = lazySchema(() => z.coerce.number().int().min(1).max(MOST_PAGES));
const citation = lazySchema(() => z.uuid());

export function validateReaderSearch(search: Record<string, unknown>): ReaderSearch {
  const pageValue = page().safeParse(search["page"]);
  const citationValue = citation().safeParse(search["citation"]);
  return {
    ...(pageValue.success ? { page: pageValue.data } : {}),
    ...(citationValue.success ? { citation: citationValue.data } : {}),
  };
}
