import {
  createContext,
  type MouseEvent,
  type ReactNode,
  use,
  useEffect,
  useId,
  useMemo,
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
 * How one naming of a part in the address has been answered so far, shared by the whole page. It is
 * the naming's, not one drawing of the part's: the part is drawn again whenever its own content is
 * read again, and what was done for the naming carries on across that.
 */
interface Arrival {
  /** The naming: the address's fragment and how many times the page's contents had been used. */
  naming: string | null;
  /** The part it names has been brought into view. */
  arrived: boolean;
  /** It is over: the student has moved through the page themselves since the part was named. */
  over: boolean;
  /**
   * The page is travelling to the part, in a smooth scroll of its own: its steps are not judged.
   * When it is not, a scroll that leaves the part away from its place is not ours.
   */
  travelling: boolean;
  /**
   * How far down the column stood when a scroll ended in the middle of a travel, with the part away
   * from its place and the page the size it was: the travel was cut short there by someone else,
   * unless a later step finds the column somewhere else (the end heard was then an earlier scroll's,
   * and the travel goes on). Null while no such end stands.
   */
  cutAt: number | null;
  /**
   * The page's height when the part was last brought into view. Any other is the page having changed
   * shape since, whenever that is noticed and by whatever reports it; the same is not.
   */
  height: number | null;
}

/** A naming nothing has been done for yet. */
function unanswered(naming: string | null): Arrival {
  return { naming, arrived: false, over: false, travelling: false, cutAt: null, height: null };
}

/**
 * Where on the page the student is being taken, which the Settings screen provides from the router
 * (`useSettingsPlace`): the fragment of the address (`memory` in `/settings#memory`, with or without
 * its `#`; empty where nothing names a part), how many times the page's own contents have been used to
 * go somewhere, so choosing the part already named goes there again, and how that naming has been
 * answered so far.
 */
interface SettingsPlace {
  hash: string;
  jumps: number;
  arrival: { current: Arrival };
}

export const SettingsAddress = createContext<SettingsPlace>({
  hash: "",
  jumps: 0,
  arrival: { current: unanswered(null) },
});

/**
 * What a student does to move through the page themselves, with a wheel, a finger, a key, a press,
 * or an activation however it is made (a screen reader's or a voice's arrives as a click alone): from
 * then on, the page is theirs.
 */
const OWN_MOVES = ["wheel", "touchstart", "keydown", "pointerdown", "click"] as const;

/**
 * Keys that do nothing alone (UI Events' modifier keys): held for another key, or pressed to change
 * the keyboard's state or its language, as a student writing in Arabic and English does while a page
 * loads. Pressing one is not a move through the page.
 */
const MODIFIER_KEYS: ReadonlySet<string> = new Set([
  "Alt",
  "AltGraph",
  "CapsLock",
  "Control",
  "Fn",
  "FnLock",
  "Hyper",
  "Meta",
  "NumLock",
  "ScrollLock",
  "Shift",
  "Super",
  "Symbol",
  "SymbolLock",
]);

/** The naming a place makes: null where the address names no part. */
function namingOf(hash: string, jumps: number): string | null {
  return hash.replace(/^#/, "") === "" ? null : `${hash}:${jumps}`;
}

/**
 * The record of `naming`, begun afresh when the address has named something else since. The page and
 * the part it names both ask for it, in whichever order their effects run.
 */
function arrivalFor(record: { current: Arrival }, naming: string): Arrival {
  if (record.current.naming !== naming) record.current = unanswered(naming);
  return record.current;
}

/**
 * The page's place for its parts, from the address's fragment and the count of the contents' uses.
 * From the moment the address names a part, the student's own move ends that naming for good: one who
 * has gone somewhere else while the part was loading is not taken to it, and one who has moved on
 * since it arrived is not brought back. Used once, by the page.
 */
export function useSettingsPlace(hash: string, jumps: number): SettingsPlace {
  const arrival = useRef<Arrival>(unanswered(null));
  const naming = namingOf(hash, jumps);
  useEffect(() => {
    if (naming === null) return undefined;
    const mine = arrivalFor(arrival, naming);
    if (mine.over) return undefined;
    const stop = () => {
      for (const move of OWN_MOVES) window.removeEventListener(move, end, true);
    };
    const end = (event: Event) => {
      if (event instanceof KeyboardEvent && MODIFIER_KEYS.has(event.key)) return;
      mine.over = true;
      stop();
    };
    for (const move of OWN_MOVES) {
      window.addEventListener(move, end, { capture: true, passive: true });
    }
    return stop;
  }, [naming]);
  return useMemo(() => ({ hash, jumps, arrival }), [hash, jumps]);
}

/**
 * Whether `part` lies where bringing it into view leaves it: its top at the column's, less its own
 * scroll margin, or as near as the column's end allows.
 */
function restsInView(part: HTMLElement, column: Element): boolean {
  const lead = Number.parseFloat(getComputedStyle(part).scrollMarginTop) || 0;
  const offset = part.getBoundingClientRect().top - column.getBoundingClientRect().top;
  const atEnd = column.scrollTop >= column.scrollHeight - column.clientHeight - 1;
  return Math.abs(offset - lead) <= 1 || (atEnd && offset > lead);
}

/**
 * Brings a part of the page into view when the address names it (`/settings#memory`), once its own
 * content is `ready`. Its heading takes focus, so a keyboard or screen-reader user starts there too.
 * Once for each naming, however often the part's content is read again: at once when the page opens
 * there, and travelling there when the page's own contents were used (at once again where motion is
 * reduced, 09-motion.md §5).
 *
 * The part is then kept where it was brought while the rest of the page takes shape: what is still
 * loading above it (the facts Eulen remembers, the plan's levels) would otherwise push it out of view
 * after it arrived. That goes on while the part's own content is read again. It ends with the
 * student's own move (`useSettingsPlace`), or with a scroll that is not this hook's own (a script's,
 * a screen reader's), and never resumes.
 *
 * A scroll does not say whose it is, so the page's size does. One that finds the part away from its
 * place once the page has changed size is the page taking shape: answers landing within a frame of
 * each other push the part again before the scroll that brought it back is reported, and it is
 * brought back once more. One that finds it away with the page the size it was is someone else's.
 *
 * While the page travels to the part, its scrolls are the travel's own steps and are not judged: a
 * travel begun in the middle of another first carries on the old way (105 to 138 px in Chromium and
 * Firefox), so nearer or farther says nothing. More arriving on the way sends the travel on to where
 * the part now is, rather than ending it with a jump (and an instant scroll in the middle of a smooth
 * one can miss: on a bare page, Chromium ended 53 to 171 px past the place asked for). The travel is
 * over when the part is found at its place. A scroll that ends (`scrollend`, reported once, at the
 * end of the last scroll, in every engine) with the part elsewhere and the page the size it was has
 * been cut short by someone else, and the page then stays where that put it. That is acted on only
 * when the page next changes size, and not if a step has since found the column somewhere else: the
 * end heard may be an earlier scroll's. (A step that finds the column where the end left it is that
 * same scroll: WebKit reports a scroll after its end, Chromium and Firefox before.)
 *
 * This is the only thing that brings a part into view. No element carries the address as its `id`, so
 * the browser's own handling of an address's fragment, and the router's, find nothing to scroll to.
 * With one, the router brought the part's place into view before the part had loaded, a first jump
 * before the real one; and WebKit, laying the page out again after the part arrived, brought it to
 * another place than this one (its first content against the edge, its rule above the view).
 */
function useAddressedPart(anchor: string | undefined, ready: boolean) {
  const { hash, jumps, arrival: record } = use(SettingsAddress);
  const partRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const addressed = anchor !== undefined && hash.replace(/^#/, "") === anchor;
  const naming = addressed ? namingOf(hash, jumps) : null;
  useEffect(() => {
    const part = partRef.current;
    if (naming === null || part === null) return undefined;
    const arrival = arrivalFor(record, naming);
    if (arrival.over) return undefined;
    const column = part.closest(".eulen-settings-page");
    const page = part.closest<HTMLElement>(".eulen-settings");
    /** Brings the part into view: travelling there, or at once. */
    const bring = (travel: boolean) => {
      part.scrollIntoView({ block: "start", behavior: travel ? "smooth" : "auto" });
      arrival.height = page?.offsetHeight ?? null;
      // A travel is under way only where there is somewhere to go.
      arrival.travelling = travel && column !== null && !restsInView(part, column);
      arrival.cutAt = null;
    };
    if (!arrival.arrived) {
      if (!ready) return undefined;
      arrival.arrived = true;
      headingRef.current?.focus({ preventScroll: true });
      bring(jumps > 0 && !prefersReducedMotion());
    }
    // Kept in place from here on, whether or not its own content is being read again.
    if (column === null || page === null) return undefined;

    let observer: ResizeObserver | undefined;
    const stop = () => {
      observer?.disconnect();
      column.removeEventListener("scroll", followScroll);
      column.removeEventListener("scrollend", followScroll);
    };
    /** The page has changed size since the part was last brought into view. */
    const followSize = () => {
      if (arrival.cutAt === null) {
        bring(arrival.travelling);
      } else {
        // The travel was cut short, and nothing since has shown otherwise: the page stays where
        // that put it.
        arrival.over = true;
        stop();
      }
    };
    /** A scroll of the column, or the end of one. */
    const followScroll = (event: Event) => {
      if (arrival.over) {
        stop();
      } else if (restsInView(part, column)) {
        arrival.travelling = false;
        arrival.cutAt = null;
      } else if (page.offsetHeight !== arrival.height) {
        // Reported after more had arrived above the part, ahead of the observer's own report of it.
        followSize();
      } else if (!arrival.travelling) {
        arrival.over = true;
        stop();
      } else if (event.type === "scrollend") {
        // Not acted on until the page next changes size: the end heard may be an earlier scroll's
        // (the student's wheel a moment before, the travel's own first leg).
        arrival.cutAt = column.scrollTop;
      } else if (arrival.cutAt !== null && Math.abs(column.scrollTop - arrival.cutAt) > 1) {
        // A step that finds the column elsewhere: the travel goes on. One that finds it where the
        // end left it is that same scroll, which WebKit reports after its end.
        arrival.cutAt = null;
      }
    };
    column.addEventListener("scroll", followScroll, { passive: true });
    column.addEventListener("scrollend", followScroll, { passive: true });
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(() => {
        if (arrival.over) {
          stop();
        } else if (page.offsetHeight !== arrival.height) {
          followSize();
        }
      });
      observer.observe(page);
    }
    return stop;
  }, [naming, ready, jumps, record]);
  return { partRef, headingRef };
}

/** A chapter's number as its numeral: two digits, in the interface's own (`01`, `٠١`). */
function numeral(intl: IntlShape, number: number): string {
  return intl.formatNumber(number, { minimumIntegerDigits: 2, useGrouping: false });
}

/**
 * The page's contents (23-settings-account.md §3): its chapters by number and name, each a link to its
 * place on the page (`/settings#eulen`), under the sliding highlight (09-motion.md §4.10). Shown only
 * where the chapters' margins stand beside their columns (settings.css). `onJump`
 * takes the student there in place; a link opened another way (a new tab) is left to the browser.
 */
export function SettingsContents({ onJump }: { onJump: (chapter: ChapterId) => void }) {
  const t = useT();
  const intl = useIntl();
  return (
    // Named for assistive technology by the page's own title; it shows no label of its own.
    <nav className="eulen-settings-contents" aria-label={t("settings.title")}>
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
