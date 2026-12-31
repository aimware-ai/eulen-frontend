import { useNavigate } from "@tanstack/react-router";
import { useId, useState } from "react";
import { type IntlShape, useIntl } from "react-intl";
import { Button } from "../../components/button";
import { RetractedBadge } from "../../components/source/Retracted";
import { isPlainClick } from "../../lib/layout/click";
import { ApiError } from "../../lib/api";
import type { CardSet } from "../cards/api";
import { flatten as flattenSets, useSets } from "../cards/queries";
import { type Course, courseLabel, languageOf, nameIn } from "../courses/api";
import { useCourseSearch } from "../courses/queries";
import type { LibraryItem } from "../library/api";
import { useLibraryItems } from "../library/queries";
import { usesCourses } from "../preferences/profile";
import { useMe } from "../preferences/usePreferences";
import type { DocumentSummary } from "../writer/api";
import { flatten as flattenDocuments, useDocuments } from "../writer/queries";
import type { HistoryMessageId } from "./messages";

/** How many of a kind are shown before the student asks for the rest. */
const SHOWN = 3;

/** One thing found, of any kind but a conversation. */
interface Hit {
  id: string;
  title: string;
  detail: string | null;
  /** A paper known to have been retracted. */
  retracted?: boolean;
  href: string;
}

/** What a search of one kind has come to. */
interface Found {
  label: HistoryMessageId;
  failed: HistoryMessageId;
  hits: readonly Hit[];
  /** Nothing is known yet. */
  pending: boolean;
  isError: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  moreFailed: boolean;
  more: () => void;
  retry: () => void;
}

/** The parts of an infinite query these groups read. */
interface PagedQuery {
  data: unknown;
  error: unknown;
  isPending: boolean;
  isError: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  fetchNextPage: () => Promise<unknown>;
  refetch: () => Promise<unknown>;
}

function stateOf(query: PagedQuery): Omit<Found, "label" | "failed" | "hits"> {
  return {
    pending: query.isPending,
    // A plan without this part of Eulen has nothing of the kind to find, which is not a failure.
    isError:
      query.isError &&
      query.data === undefined &&
      !(query.error instanceof ApiError && query.error.status === 403),
    hasMore: query.hasNextPage,
    loadingMore: query.isFetchingNextPage,
    moreFailed: query.isFetchNextPageError,
    more: () => void query.fetchNextPage(),
    retry: () => void query.refetch(),
  };
}

const dated = (intl: IntlShape, id: HistoryMessageId, at: Date) =>
  intl.formatMessage(
    { id },
    {
      date: intl.formatDate(at, {
        day: "numeric",
        month: "short",
        ...(at.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }),
      }),
    },
  );

const itemHit = (intl: IntlShape, item: LibraryItem): Hit => ({
  id: item.id,
  title: item.title,
  detail:
    item.created_at === null
      ? null
      : dated(intl, "history.search.added", new Date(item.created_at)),
  retracted: item.source_retracted,
  href: `/library/${encodeURIComponent(item.id)}`,
});

const documentHit = (intl: IntlShape, document: DocumentSummary): Hit => ({
  id: document.id,
  title: document.title,
  detail: dated(intl, "history.search.edited", new Date(document.updated_at)),
  href: `/writer/${encodeURIComponent(document.id)}`,
});

const setHit = (intl: IntlShape, set: CardSet): Hit => ({
  id: set.id,
  title: set.title,
  detail: intl.formatMessage({ id: "history.search.cards" }, { count: set.card_count }),
  href: `/cards/${encodeURIComponent(set.id)}`,
});

/** A course, by its name and code; its university is said only where the person has none of their own. */
const courseHit = (intl: IntlShape, course: Course, elsewhere: boolean): Hit => ({
  id: course.id,
  title: courseLabel(languageOf(intl), course),
  detail: elsewhere ? nameIn(languageOf(intl), course.university) : null,
  href: `/courses/${encodeURIComponent(course.id)}`,
});

/**
 * The courses a search names: the person's own university's, or any where they hold none. Absent for a
 * researcher, whom Courses are not for. The catalogue answers with one list, so there is no more to ask.
 */
function useCourseResults(q: string): readonly Found[] {
  const intl = useIntl();
  const me = useMe().data;
  const allowed = usesCourses(me);
  const own = me?.university?.id ?? null;
  const courses = useCourseSearch(allowed ? q : "", own);
  if (!allowed) return [];
  return [
    {
      label: "history.search.courses",
      failed: "history.search.courses.failed",
      hits: (courses.data ?? []).map((course) => courseHit(intl, course, own === null)),
      // The last search's courses stay in place while the next is asked; they are not its answer.
      pending: courses.isPending || courses.isPlaceholderData,
      isError: courses.isError && courses.data === undefined,
      hasMore: false,
      loadingMore: false,
      moreFailed: false,
      more: () => undefined,
      retry: () => void courses.refetch(),
    },
  ];
}

/** Everything but conversations that holds the words of a search; nothing is asked while `q` is empty. */
export function useOtherResults(q: string): readonly Found[] {
  const intl = useIntl();
  const enabled = q !== "";
  const items = useLibraryItems({ q, kind: null, tag: null, course: null }, enabled);
  const documents = useDocuments({ q, course: null }, enabled);
  const sets = useSets({ query: q }, enabled);
  const courses = useCourseResults(q);
  return [
    ...courses,
    {
      label: "history.search.library",
      failed: "history.search.library.failed",
      hits: (items.data?.pages.flatMap((page) => page.body) ?? []).map((item) =>
        itemHit(intl, item),
      ),
      ...stateOf(items),
    },
    {
      label: "history.search.documents",
      failed: "history.search.documents.failed",
      hits: flattenDocuments(documents.data).map((document) => documentHit(intl, document)),
      ...stateOf(documents),
    },
    {
      label: "history.search.sets",
      failed: "history.search.sets.failed",
      hits: flattenSets(sets.data).map((set) => setHit(intl, set)),
      ...stateOf(sets),
    },
  ];
}

function Group({ found }: { found: Found }) {
  const intl = useIntl();
  const navigate = useNavigate();
  const heading = useId();
  const [open, setOpen] = useState(false);
  const { hits } = found;
  if (hits.length === 0 && !found.isError) return null;
  const shown = open ? hits : hits.slice(0, SHOWN);
  const more = hits.length > shown.length || found.hasMore;
  return (
    <section className="eulen-history-group" aria-labelledby={heading}>
      <h2 id={heading} className="eulen-history-heading">
        {intl.formatMessage({ id: found.label })}
      </h2>
      {found.isError ? (
        <div className="eulen-history-more" role="alert">
          <span>{intl.formatMessage({ id: found.failed })}</span>
          <Button variant="outline" size="sm" onClick={found.retry}>
            {intl.formatMessage({ id: "history.tryAgain" })}
          </Button>
        </div>
      ) : null}
      {shown.length === 0 ? null : (
        <ul className="eulen-history-hits" aria-labelledby={heading}>
          {shown.map((hit) => (
            <li key={hit.id}>
              <a
                href={hit.href}
                className="eulen-history-link"
                onClick={(event) => {
                  // A plain click opens it in place; another (a new tab, a modifier) keeps the link's.
                  if (!isPlainClick(event)) return;
                  event.preventDefault();
                  void navigate({ href: hit.href });
                }}
              >
                <span
                  className="eulen-history-title"
                  dir="auto"
                  data-untitled={hit.title.trim() === "" ? "" : undefined}
                >
                  {hit.title.trim() === ""
                    ? intl.formatMessage({ id: "history.search.untitled" })
                    : hit.title}
                </span>
                {hit.detail === null && !hit.retracted ? null : (
                  <span className="eulen-history-details">
                    {hit.retracted ? <RetractedBadge /> : null} {hit.detail}
                  </span>
                )}
              </a>
            </li>
          ))}
        </ul>
      )}
      {found.moreFailed && open ? (
        <p className="eulen-history-more" role="alert">
          {intl.formatMessage({ id: "history.moreFailed" })}
        </p>
      ) : null}
      {more ? (
        <Button
          variant="ghost"
          size="sm"
          className="eulen-history-show"
          loading={found.loadingMore}
          aria-describedby={heading}
          onClick={() => {
            if (open || hits.length <= SHOWN) found.more();
            setOpen(true);
          }}
        >
          {intl.formatMessage({ id: "history.search.more" })}
        </Button>
      ) : null}
    </section>
  );
}

/**
 * What a search found besides conversations (20-chat.md §15): courses, the Library, Writer's documents,
 * and card sets, each a short list under its name with the rest a press away. A kind with nothing is left out.
 */
export function OtherResults({ q, results }: { q: string; results: readonly Found[] }) {
  // Another search starts each list short again.
  return results.map((found) => <Group key={`${found.label}:${q}`} found={found} />);
}
