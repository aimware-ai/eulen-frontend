import {
  createContext,
  type MouseEvent,
  type ReactNode,
  use,
  useEffect,
  useId,
  useRef,
} from "react";
import { type IntlShape, useIntl } from "react-intl";
import { ItemHighlight } from "../../components/highlight/ItemHighlight";
import type { MessageId } from "../../lib/i18n/messages";
import { isPlainClick } from "../../lib/layout/click";
import { prefersReducedMotion } from "../../lib/motion/reduced-motion";
import { cue, soundInput } from "../../lib/sound/sound";
import "../shell/shell.css";
import { CHAPTERS, type ChapterId, chapterOf } from "./chapters";
import "./settings.css";

const LRI = String.fromCodePoint(0x2066);
const PDI = String.fromCodePoint(0x2069);

/**
 * `text` kept left to right inside a sentence of either direction (LRI … PDI): an email address, whose
 * digits and punctuation an Arabic sentence would otherwise reorder (CLAUDE.md §5). A string, so it
 * also works where only text is taken, such as a dialog's title.
 */
export function ltr(text: string): string {
  return `${LRI}${text}${PDI}`;
}

/** `t(id, values)`, typed to the catalog. */
export function useT(): (id: MessageId, values?: Record<string, string | number>) => string {
  const intl = useIntl();
  return (id, values) => intl.formatMessage({ id }, values);
}

/**
 * Where on the page the student is being taken, which the Settings screen provides from the router:
 * the fragment of the address (`memory` in `/settings#memory`, with or without its `#`; empty where
 * nothing names a part), and how many times the page's own contents have been used to go somewhere, so
 * choosing the part already named goes there again.
 */
export interface SettingsPlace {
  hash: string;
  jumps: number;
}

export const SettingsAddress = createContext<SettingsPlace>({ hash: "", jumps: 0 });

/** What a student does to move through the page themselves: from then on, the page is theirs. */
const OWN_MOVES = ["wheel", "touchstart", "keydown", "pointerdown"] as const;

/**
 * Brings a part of the page into view when the address names it (`/settings#memory`), once its own
 * content is `ready`. Its heading takes focus, so a keyboard or screen-reader user starts there too.
 * Once per arrival at that address: at once when the page opens there, and travelling there when the
 * page's own contents were used (at once again where motion is reduced, 09-motion.md §5).
 *
 * The part is then kept where it was brought while the rest of the page takes shape: what is still
 * loading above it (the facts Eulen remembers, the plan's levels) would otherwise push it out of view
 * after it arrived. It is kept until the student moves through the page themselves, and never after.
 *
 * This is the only thing that brings a part into view. No element carries the address as its `id`, so
 * the browser's own handling of an address's fragment, and the router's, find nothing to scroll to.
 * With one, the router brought the part's place into view before the part had loaded, a first jump
 * before the real one; and WebKit, laying the page out again after the part arrived, brought it to
 * another place than this one (its first content against the edge, its rule above the view).
 */
function useAddressedPart(anchor: string | undefined, ready: boolean) {
  const { hash, jumps } = use(SettingsAddress);
  const partRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const addressed = anchor !== undefined && hash.replace(/^#/, "") === anchor;
  const arrival = addressed && ready ? `${hash}:${jumps}` : null;
  useEffect(() => {
    const part = partRef.current;
    if (arrival === null || part === null) return undefined;
    headingRef.current?.focus({ preventScroll: true });
    part.scrollIntoView({
      block: "start",
      behavior: jumps > 0 && !prefersReducedMotion() ? "smooth" : "auto",
    });

    const page = part.closest<HTMLElement>(".eulen-settings");
    if (page === null || typeof ResizeObserver === "undefined") return undefined;
    // The page's height as the part was brought into view. A report of any other is the page having
    // changed shape since, whenever the observer first reports; a report of the same is not.
    let height = page.offsetHeight;
    const observer = new ResizeObserver(() => {
      if (page.offsetHeight === height) return;
      height = page.offsetHeight;
      part.scrollIntoView({ block: "start" });
    });
    const release = () => {
      observer.disconnect();
      for (const move of OWN_MOVES) window.removeEventListener(move, release, true);
    };
    observer.observe(page);
    for (const move of OWN_MOVES) {
      window.addEventListener(move, release, { capture: true, passive: true });
    }
    return release;
  }, [arrival, jumps]);
  return { partRef, headingRef };
}

/** A chapter's number as its numeral: two digits, in the interface's own (`01`, `٠١`). */
function numeral(intl: IntlShape, number: number): string {
  return intl.formatNumber(number, { minimumIntegerDigits: 2, useGrouping: false });
}

/**
 * The page's contents (23-settings-account.md §3): its chapters by number and name, each a link to its
 * place on the page (`/settings#eulen`), under the sliding highlight (09-motion.md §4.10). `onJump`
 * takes the student there in place; a link opened another way (a new tab) is left to the browser.
 */
export function SettingsContents({ onJump }: { onJump: (chapter: ChapterId) => void }) {
  const t = useT();
  const intl = useIntl();
  const labelId = useId();
  return (
    <nav className="eulen-settings-contents" aria-labelledby={labelId}>
      <p className="eulen-settings-contents-label" id={labelId}>
        {t("settings.contents.label")}
      </p>
      {/* The highlight stands beside the list, as the rail's does: a list holds only its items. */}
      <div className="eulen-settings-contents-names">
        <ItemHighlight
          items=".eulen-settings-contents-link"
          className="eulen-settings-contents-highlight"
        />
        <ol className="eulen-settings-contents-list">
          {CHAPTERS.map((chapter, index) => (
            <li key={chapter.id}>
              <a
                className="eulen-settings-contents-link"
                href={`/settings#${chapter.id}`}
                onClick={(event: MouseEvent<HTMLAnchorElement>) => {
                  if (!isPlainClick(event)) return;
                  event.preventDefault();
                  cue("navigate", { emphasis: "subtle", input: soundInput(event) });
                  onJump(chapter.id);
                }}
              >
                {/* The list numbers its own items for assistive technology; the numeral is its drawing. */}
                <span className="eulen-settings-contents-number" aria-hidden="true">
                  {numeral(intl, index + 1)}
                </span>
                <span>{t(chapter.title)}</span>
              </a>
            </li>
          ))}
        </ol>
      </div>
    </nav>
  );
}

/**
 * One chapter of Settings (23-settings-account.md §3): its number, its name as a level-2 heading a
 * screen reader can jump to, and a line saying what it holds, beside the parts it is made of. The
 * chapter is its own address (`/settings#{id}`), and is brought into view once `ready`.
 */
export function SettingsChapter({
  id,
  ready = true,
  children,
}: {
  id: ChapterId;
  ready?: boolean;
  children: ReactNode;
}) {
  const t = useT();
  const intl = useIntl();
  const chapter = chapterOf(id);
  const headingId = useId();
  const { partRef, headingRef } = useAddressedPart(id, ready);
  return (
    <section ref={partRef} className="eulen-settings-chapter" aria-labelledby={headingId}>
      <header className="eulen-settings-chapter-head">
        <span className="eulen-settings-numeral" aria-hidden="true">
          {numeral(intl, chapter.number)}
        </span>
        <h2 ref={headingRef} className="eulen-settings-chapter-title" id={headingId} tabIndex={-1}>
          {t(chapter.title)}
        </h2>
        <p className="eulen-settings-chapter-note">{t(chapter.note)}</p>
      </header>
      <div className="eulen-settings-chapter-body">{children}</div>
    </section>
  );
}

/**
 * One part of a chapter: with a `title`, a named section under a heading (level 3 inside a chapter,
 * the default; level 2 where the part stands on the page alone), with an optional note under it;
 * without one, the chapter's own opening. A titled part with an `anchor` can be linked to
 * (`/settings#{anchor}`), and is brought into view once `ready`.
 */
export function SettingsBlock({
  title,
  note,
  anchor,
  ready = true,
  headingLevel = 3,
  children,
}:
  | {
      title: string;
      note?: ReactNode;
      anchor?: string;
      ready?: boolean;
      headingLevel?: 2 | 3;
      children: ReactNode;
    }
  | {
      title?: never;
      note?: never;
      anchor?: never;
      ready?: never;
      headingLevel?: never;
      children: ReactNode;
    }) {
  const headingId = useId();
  const { partRef, headingRef } = useAddressedPart(anchor, ready);
  if (title === undefined) {
    return <div className="eulen-settings-block">{children}</div>;
  }
  const Heading = `h${headingLevel}` as const;
  return (
    <section ref={partRef} className="eulen-settings-block" aria-labelledby={headingId}>
      <Heading
        ref={headingRef}
        className="eulen-settings-block-title"
        id={headingId}
        {...(anchor === undefined ? {} : { tabIndex: -1 })}
      >
        {title}
      </Heading>
      {note === undefined ? null : <p className="eulen-settings-note">{note}</p>}
      {children}
    </section>
  );
}

/** A labelled value with its action beside it, wrapping under it when the line is short. */
export function SettingsRow({
  label,
  value,
  action,
}: {
  label: string;
  value: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="eulen-settings-row">
      <div className="eulen-settings-row-text">
        <span className="eulen-settings-row-label">{label}</span>
        <span className="eulen-settings-row-value">{value}</span>
      </div>
      {action === undefined ? null : <div className="eulen-settings-row-action">{action}</div>}
    </div>
  );
}
