import {
  AnnotationLayer,
  calculateHighlightRects,
  CanvasLayer,
  CustomLayer,
  Page,
  Pages,
  PDFLinkServiceContext,
  Root,
  Search,
  TextLayer,
  usePdf,
  usePdfJump,
  usePdfSelection,
  useSearch,
} from "@anaralabs/lector";
import {
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  ChevronUp,
  Copy,
  Ellipsis,
  GalleryVerticalEnd,
  ListChecks,
  ListTree,
  MessageSquareText,
  Search as SearchIcon,
  SquareArrowOutUpRight,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist/types/src/display/api";
import {
  createContext,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
  use,
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { useIntl } from "react-intl";
import { ButtonLink, IconButton, Button } from "../../components/button";
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownLinkItem,
  DropdownSeparator,
  DropdownTrigger,
} from "../../components/dropdown";
import { readNumberText, separatorsFor } from "../../components/number-field/normalize";
import { Placeholder } from "../../components/placeholder";
import { Sheet } from "../../components/sheet";
import { toast } from "../../components/toast/toast";
import { Tooltip } from "../../components/tooltip";
import { isComposing } from "../../lib/composing";
import { isolate } from "../../lib/i18n/isolate";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { cue } from "../../lib/sound/sound";
import { type Draft, TEACH_BACK } from "../drafts";
import type { PassageQuestion } from "./ask";
import { readerPages } from "./focus";
import type { MessageId } from "./messages";
import { ReaderLinkService } from "./links";
import { locateQuote } from "./locate";
import { type OutlineEntry, type Section, withPages } from "./outline";
import { DOCUMENT_OPTIONS, documentWorker } from "./pdfjs";
import { ReaderI18n } from "./ReaderI18n";
import "./reader.css";
import { remToPx } from "../../lib/layout/scale";

/** A cited passage to show: its page, its words, and the backend's rectangle of it, as fractions. */
export interface PassageTarget {
  page: number;
  quote: string;
  bbox: Rect | null;
}

/** A rectangle on a page, as fractions of the page (top-left origin), as the backend stores them. */
export interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

/** Why a file could not be shown. */
export type ReaderFailure = "password" | "damaged" | "failed";

export interface ReaderViewProps {
  /** The file's bytes; PDF.js is given its own copy. */
  data: ArrayBuffer;
  /** The file's title, as the student named it: in citations they copy, and the toolbar's name. */
  title: string;
  /** `page`: the reader's own address, full width. `panel`: beside the conversation, narrow. */
  mode: "page" | "panel";
  initialPage: number;
  /** A citation's passage to show and highlight. */
  target?: PassageTarget | null | undefined;
  /** The page on screen changed (from 1), with the file's page count. */
  onPageChange?: ((page: number, pages: number) => void) | undefined;
  /**
   * Hands a selected passage to the composer (34-reader-architecture.md §10), with the question to start
   * from where the student chose one.
   */
  onAsk?:
    ((passage: { text: string; page: number }, question?: PassageQuestion) => void) | undefined;
  /** Starts a flashcard from a selected passage (35-reader.md §5.4). */
  onMakeCard?: ((passage: { text: string; page: number }) => void) | undefined;
  /** Where a quiz on one section of the file is made, for the contents (35-reader.md §5.2). */
  quizHref?: ((section: { title: string; from: number; to: number }) => string) | undefined;
  /** Saves a selected passage to the Library; resolves with whether it is there now (F2). */
  onSave?: ((passage: { text: string; page: number }) => Promise<boolean>) | undefined;
  /** In the panel: the full reader's address for this file at this place. */
  fullHref?: ((page: number) => string) | undefined;
  /** Where the browser can open the file itself (a live presigned address), or null. */
  newTabHref?: string | null | undefined;
  /** Renders the full reader's address in-app (a router link). */
  renderLink?: ButtonLinkRender | undefined;
  /** At the toolbar's start on the reader's page: the way back. */
  leading?: ReactNode;
  onFailed: (failure: ReaderFailure) => void;
}

type ButtonLinkRender = Parameters<typeof ButtonLink>[0]["render"];

/** The zoom steps Zoom in and Zoom out move through. */
const ZOOM_STEPS = [0.5, 0.67, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4] as const;
const ZOOM_LIMITS = { minZoom: 0.5, maxZoom: 4 };
/** Space kept around a page fitted whole, in rem. */
const FIT_MARGIN_REM = 2;
/** How many matches on a page are drawn; the rest of the file's matches are counted, not drawn. */
const DRAWN_MATCHES = 50;

interface Marks {
  passage: (Rect & { page: number })[];
  current: (Rect & { page: number })[];
  others: (Rect & { page: number })[];
}

const NO_MARKS: Marks = { passage: [], current: [], others: [] };

const MarksContext = createContext<Marks>(NO_MARKS);

function failureOf(error: unknown, phase: string): ReaderFailure {
  const name = error instanceof Error ? error.name : "";
  if (name === "PasswordException") return "password";
  if (phase === "pdfjs-load") return "failed";
  // Anything else PDF.js could not read (`InvalidPDFException`, `FormatError`, a page it cannot lay out).
  return "damaged";
}

/** A page's text as Lector and PDF.js address it: its items' strings, joined. */
async function pageText(page: PDFPageProxy): Promise<string> {
  const content = await page.getTextContent();
  let text = "";
  for (const item of content.items) if ("str" in item) text += item.str;
  return text;
}

/** Text positions on `page` as fractions of it. */
async function fractionRects(
  page: PDFPageProxy,
  pageNumber: number,
  matchIndex: number,
  matchLength: number,
): Promise<(Rect & { page: number })[]> {
  const viewport = page.getViewport({ scale: 1 });
  const rects = await calculateHighlightRects(page, {
    pageNumber,
    text: "",
    matchIndex,
    matchLength,
  });
  return rects.map((rect) => ({
    page: pageNumber,
    top: rect.top / viewport.height,
    left: rect.left / viewport.width,
    width: rect.width / viewport.width,
    height: rect.height / viewport.height,
  }));
}

/** A rectangle's place over its page, in the page's own (unmirrored) geometry. */
function markStyle(rect: Rect) {
  return {
    insetBlockStart: `${rect.top * 100}%`,
    insetInlineStart: `${rect.left * 100}%`,
    inlineSize: `${rect.width * 100}%`,
    blockSize: `${rect.height * 100}%`,
  };
}

/** Where a page begins, said to assistive technology before its text (the canvas is hidden). */
function PageLabel({ page }: { page: number }) {
  const intl = useIntl();
  return (
    <p className="eulen-visually-hidden">
      {intl.formatMessage({ id: "reader.pageRegion" }, { page })}
    </p>
  );
}

/** The marks drawn over one page: the cited passage, the current match, the page's other matches. */
function PageMarks({ page }: { page: number }) {
  const marks = use(MarksContext);
  return (
    <div className="eulen-reader-marks" aria-hidden="true">
      {marks.others
        .filter((rect) => rect.page === page)
        .map((rect, index) => (
          // Rectangles have no identity beyond their place.
          // oxlint-disable-next-line react/no-array-index-key
          <span key={`o${index}`} className="eulen-reader-match" style={markStyle(rect)} />
        ))}
      {marks.passage
        .filter((rect) => rect.page === page)
        .map((rect, index) => (
          // oxlint-disable-next-line react/no-array-index-key
          <span key={`p${index}`} className="eulen-reader-passage" style={markStyle(rect)} />
        ))}
      {marks.current
        .filter((rect) => rect.page === page)
        .map((rect, index) => (
          // oxlint-disable-next-line react/no-array-index-key
          <span
            key={`c${index}`}
            className="eulen-reader-match"
            data-current=""
            style={markStyle(rect)}
          />
        ))}
    </div>
  );
}

/** The page on screen, told to the caller as it changes. */
function PageReporter({ onPageChange }: { onPageChange?: ReaderViewProps["onPageChange"] }) {
  const page = usePdf((state) => state.currentPage);
  const pages = usePdf((state) => state.pdfDocumentProxy.numPages);
  const report = useEffectEvent((at: number, total: number) => onPageChange?.(at, total));
  useEffect(() => {
    if (page >= 1) report(page, pages);
  }, [page, pages]);
  return null;
}

/**
 * Opens at the page asked for. Lector loads that page first but lays the pages out from the top, so the
 * reader moves there itself, at once, as soon as the pages are laid out.
 */
function useOpenAt(page: number) {
  const laidOut = usePdf((state) => state.virtualizer !== null);
  const pages = usePdf((state) => state.pdfDocumentProxy.numPages);
  const { jumpToPage } = usePdfJump();
  const done = useRef(false);
  useEffect(() => {
    if (done.current || !laidOut) return;
    done.current = true;
    if (page > 1) jumpToPage(Math.min(page, pages), { align: "start", behavior: "auto" });
  }, [laidOut, page, pages, jumpToPage]);
}

/** Shows the cited passage once the file is open: its sentence when found, its area, or its page. */
function usePassage(
  target: PassageTarget | null | undefined,
  setMarks: (update: (marks: Marks) => Marks) => void,
  announce: (words: string) => void,
) {
  const intl = useIntl();
  const reduced = useReducedMotion();
  const loadPage = usePdf((state) => state.loadPdfPageProxy);
  const pages = usePdf((state) => state.pdfDocumentProxy.numPages);
  const { jumpToPage, scrollToHighlightRects } = usePdfJump();
  // The pages' scroller exists once the pages are laid out; nothing can be shown before it.
  const laidOut = usePdf((state) => state.virtualizer !== null);
  // One passage is shown once, whatever renders follow; a different one is shown in its turn.
  const key =
    target === null || target === undefined
      ? null
      : `${target.page}|${target.quote}|${JSON.stringify(target.bbox)}`;
  const shown = useRef<string | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (target === null || target === undefined || key === null || shown.current === key) return;
    if (!laidOut || target.page < 1 || target.page > pages) return;
    shown.current = key;
    const behavior = reduced ? "auto" : "smooth";
    void (async () => {
      let rects: (Rect & { page: number })[] = [];
      let found: "sentence" | "area" | "page" = "page";
      try {
        const page = await loadPage(target.page);
        const match = locateQuote(await pageText(page), target.quote);
        if (match !== null) {
          rects = await fractionRects(page, target.page, match.start, match.end - match.start);
          if (rects.length > 0) found = "sentence";
        }
        if (rects.length === 0 && target.bbox !== null) {
          rects = [{ page: target.page, ...target.bbox }];
          found = "area";
        }
        if (!mounted.current) return;
        setMarks((marks) => ({ ...marks, passage: rects }));
        const viewport = page.getViewport({ scale: 1 });
        const first = rects[0];
        const scrolled =
          first !== undefined &&
          scrollToHighlightRects(
            [
              {
                pageNumber: target.page,
                top: first.top * viewport.height,
                left: first.left * viewport.width,
                width: first.width * viewport.width,
                height: first.height * viewport.height,
              },
            ],
            "pixels",
            "center",
            0,
            behavior,
          );
        if (!scrolled) jumpToPage(target.page, { align: "start", behavior });
      } catch {
        if (!mounted.current) return;
        jumpToPage(target.page, { align: "start", behavior });
      }
      const words: Record<typeof found, string> = {
        sentence: "reader.passage.found",
        area: "reader.passage.area",
        page: "reader.passage.page",
      };
      announce(intl.formatMessage({ id: words[found] }, { page: target.page }));
    })();
  }, [
    key,
    target,
    laidOut,
    pages,
    loadPage,
    jumpToPage,
    scrollToHighlightRects,
    setMarks,
    announce,
    intl,
    reduced,
  ]);
}

/**
 * The page the reader is moving to, while a smooth scroll is still on its way there: pressing Next
 * twice quickly goes two pages on, not to the same next page twice.
 */
const HeadingContext = createContext<RefObject<number | null> | null>(null);

/** Moves the reader to a page, at once under reduced motion. */
function useGoToPage() {
  const { jumpToPage } = usePdfJump();
  const reduced = useReducedMotion();
  const pages = usePdf((state) => state.pdfDocumentProxy.numPages);
  const headingRef = use(HeadingContext);
  return useCallback(
    (page: number) => {
      const bounded = Math.min(Math.max(1, Math.round(page)), pages);
      if (headingRef !== null) headingRef.current = bounded;
      jumpToPage(bounded, { align: "start", behavior: reduced ? "auto" : "smooth" });
    },
    [jumpToPage, pages, reduced, headingRef],
  );
}

/** The page Previous and Next count from: where the reader is going, or else where it is. */
function useBasePage(): () => number {
  const page = usePdf((state) => state.currentPage);
  const headingRef = use(HeadingContext);
  useEffect(() => {
    if (headingRef !== null && headingRef.current === page) headingRef.current = null;
  }, [page, headingRef]);
  return () => headingRef?.current ?? Math.max(page, 1);
}

/** The page field: the page on screen in the interface's digits; typed in either digit system. */
function PageField() {
  const intl = useIntl();
  const page = usePdf((state) => state.currentPage);
  const pages = usePdf((state) => state.pdfDocumentProxy.numPages);
  const goTo = useGoToPage();
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? intl.formatNumber(Math.max(page, 1), { useGrouping: false });
  const commit = () => {
    if (draft === null) return;
    const typed = readNumberText(draft, separatorsFor(intl.locale));
    setDraft(null);
    if (typed !== null && Number.isFinite(typed)) goTo(typed);
  };
  return (
    <div className="eulen-reader-page-field">
      <input
        className="eulen-reader-page-input"
        inputMode="numeric"
        aria-label={intl.formatMessage({ id: "reader.pageField" })}
        value={shown}
        size={Math.max(2, String(pages).length)}
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => setDraft(event.currentTarget.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commit();
          } else if (event.key === "Escape") {
            setDraft(null);
          }
        }}
      />
      <span className="eulen-reader-page-total">
        {intl.formatMessage({ id: "reader.pageOf" }, { total: pages })}
      </span>
    </div>
  );
}

type PageRef = Parameters<PDFDocumentProxy["getPageIndex"]>[0];

/** A destination's page reference, as PDF.js gives it (`{ num, gen }`). */
function isPageRef(value: unknown): value is PageRef {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof Reflect.get(value, "num") === "number" &&
    typeof Reflect.get(value, "gen") === "number"
  );
}

/** The file's own table of contents, with each entry's page resolved; empty when it has none. */
function useOutline(): OutlineEntry[] | null {
  const document = usePdf((state) => state.pdfDocumentProxy);
  const [outline, setOutline] = useState<OutlineEntry[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    type Node = Awaited<ReturnType<PDFDocumentProxy["getOutline"]>>[number];
    const resolve = async (node: Node, depth: number): Promise<OutlineEntry> => {
      let page: number | null = null;
      try {
        const dest =
          typeof node.dest === "string" ? await document.getDestination(node.dest) : node.dest;
        const ref: unknown = Array.isArray(dest) ? dest[0] : null;
        if (isPageRef(ref)) {
          page = (await document.getPageIndex(ref)) + 1;
        } else if (typeof ref === "number") {
          page = ref + 1;
        }
      } catch {
        page = null;
      }
      // A file's outline is the author's, and can be deep; four levels is what a reader can follow.
      const children =
        depth >= 3 ? [] : await Promise.all(node.items.map((child) => resolve(child, depth + 1)));
      return { title: node.title.trim(), page, children };
    };
    document
      .getOutline()
      .then(async (nodes) =>
        nodes === null ? [] : Promise.all(nodes.map((node) => resolve(node, 0))),
      )
      .then(
        (entries) => {
          if (!cancelled) setOutline(entries);
        },
        () => {
          if (!cancelled) setOutline([]);
        },
      );
    return () => {
      cancelled = true;
    };
  }, [document]);
  return outline;
}

function OutlineList({
  entries,
  onChoose,
  quizHref,
  renderLink,
}: {
  entries: readonly Section[];
  onChoose: (page: number) => void;
  quizHref?: ReaderViewProps["quizHref"];
  renderLink?: ButtonLinkRender;
}) {
  const intl = useIntl();
  return (
    <ul className="eulen-reader-outline-list">
      {entries.map((entry, index) => (
        // The outline's order is the file's own and fixed.
        // oxlint-disable-next-line react/no-array-index-key
        <li key={index}>
          {entry.page === null ? (
            <span className="eulen-reader-outline-entry" dir="auto">
              {entry.title || intl.formatMessage({ id: "reader.contents.untitled" })}
            </span>
          ) : (
            <button
              type="button"
              className="eulen-reader-outline-entry"
              onClick={() => onChoose(entry.page ?? 1)}
            >
              <span dir="auto">
                {entry.title || intl.formatMessage({ id: "reader.contents.untitled" })}
              </span>
              <span className="eulen-reader-outline-page">{intl.formatNumber(entry.page)}</span>
            </button>
          )}
          {quizHref === undefined || entry.page === null || entry.last === null ? null : (
            <Tooltip label={intl.formatMessage({ id: "reader.contents.quiz" })} side="bottom">
              <ButtonLink
                href={quizHref({ title: entry.title, from: entry.page, to: entry.last })}
                {...(renderLink === undefined ? {} : { render: renderLink })}
                variant="ghost"
                size="sm"
                iconOnly
                aria-label={intl.formatMessage(
                  { id: "reader.contents.quizOn" },
                  {
                    section: isolate(
                      entry.title || intl.formatMessage({ id: "reader.contents.untitled" }),
                    ),
                  },
                )}
              >
                <ListChecks strokeWidth={2} />
              </ButtonLink>
            </Tooltip>
          )}
          {entry.children.length === 0 ? null : (
            <OutlineList
              entries={entry.children}
              onChoose={onChoose}
              quizHref={quizHref}
              renderLink={renderLink}
            />
          )}
        </li>
      ))}
    </ul>
  );
}

function ContentsButton({
  quizHref,
  renderLink,
}: Pick<ReaderViewProps, "quizHref" | "renderLink">) {
  const intl = useIntl();
  const outline = useOutline();
  const pages = usePdf((state) => state.pdfDocumentProxy.numPages);
  const sections = useMemo(() => withPages(outline ?? [], pages), [outline, pages]);
  const goTo = useGoToPage();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  if (sections.length === 0) return null;
  const label = intl.formatMessage({ id: "reader.contents" });
  return (
    <>
      <Tooltip label={label} side="bottom">
        <IconButton
          ref={trigger}
          variant="ghost"
          size="sm"
          label={label}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={(event) => {
            event.preventDefault();
            setOpen(true);
          }}
        >
          <ListTree strokeWidth={2} />
        </IconButton>
      </Tooltip>
      <Sheet
        open={open}
        onOpenChange={setOpen}
        side="start"
        title={label}
        width="22rem"
        finalFocus={trigger}
      >
        <nav aria-label={label} className="eulen-reader-outline">
          <OutlineList
            entries={sections}
            quizHref={quizHref}
            renderLink={renderLink}
            onChoose={(page) => {
              setOpen(false);
              cue("navigate", { emphasis: "subtle" });
              goTo(page);
            }}
          />
        </nav>
      </Sheet>
    </>
  );
}

/** How the pages are sized: to the reader's width (capped), whole in view, or as the student zoomed. */
type Fit = "width" | "page" | null;

const FitContext = createContext<{ fit: Fit; setFit: (fit: Fit) => void }>({
  fit: "width",
  setFit: () => undefined,
});

/**
 * A page fitted to the reader's width is never drawn larger than this: on a wide screen a page across
 * the whole width is a line too long to read, so it stays at a comfortable size with the fill around it.
 */
const FIT_WIDTH_MOST = 1.5;

/** Keeps the pages fitted as the reader is resized, while a fit is chosen (05-layout.md §5). */
function FitKeeper() {
  const { fit } = use(FitContext);
  const updateZoom = usePdf((state) => state.updateZoom);
  const viewportRef = usePdf((state) => state.viewportRef);
  const viewports = usePdf((state) => state.viewports);
  const page = usePdf((state) => state.currentPage);
  // The page fitted is the one on screen when the fit is applied, not a reason to apply it again.
  const pageNow = useEffectEvent(() => page);
  useEffect(() => {
    const box = viewportRef.current;
    if (fit === null || box === null) return undefined;
    const apply = () => {
      const viewport = viewports[Math.max(pageNow(), 1) - 1] ?? viewports[0];
      if (viewport === undefined || box.clientWidth === 0) return;
      const byWidth = (box.clientWidth - remToPx(FIT_MARGIN_REM)) / viewport.width;
      const fitted =
        fit === "width"
          ? Math.min(byWidth, FIT_WIDTH_MOST)
          : Math.min(byWidth, (box.clientHeight - remToPx(FIT_MARGIN_REM)) / viewport.height);
      updateZoom(Math.min(Math.max(fitted, ZOOM_LIMITS.minZoom), ZOOM_LIMITS.maxZoom), false);
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(box);
    return () => observer.disconnect();
  }, [fit, viewportRef, viewports, updateZoom]);
  return null;
}

function useZoom() {
  const zoom = usePdf((state) => state.zoom);
  const updateZoom = usePdf((state) => state.updateZoom);
  const { setFit } = use(FitContext);
  const zoomIn = () => {
    setFit(null);
    updateZoom(ZOOM_STEPS.find((step) => step > zoom + 0.001) ?? ZOOM_LIMITS.maxZoom, false);
  };
  const zoomOut = () => {
    setFit(null);
    updateZoom(
      [...ZOOM_STEPS].toReversed().find((step) => step < zoom - 0.001) ?? ZOOM_LIMITS.minZoom,
      false,
    );
  };
  return {
    zoom,
    zoomIn,
    zoomOut,
    fitWidth: () => setFit("width"),
    fitPage: () => setFit("page"),
    canZoomIn: zoom < ZOOM_LIMITS.maxZoom - 0.001,
    canZoomOut: zoom > ZOOM_LIMITS.minZoom + 0.001,
  };
}

interface ToolbarProps {
  leading?: ReactNode;
  title: string;
  mode: ReaderViewProps["mode"];
  findOpen: boolean;
  onFind: () => void;
  fullHref?: ReaderViewProps["fullHref"];
  newTabHref?: ReaderViewProps["newTabHref"];
  quizHref?: ReaderViewProps["quizHref"];
  renderLink?: ButtonLinkRender;
}

function Toolbar({
  leading,
  title,
  mode,
  findOpen,
  onFind,
  fullHref,
  newTabHref,
  quizHref,
  renderLink,
}: ToolbarProps) {
  const intl = useIntl();
  const page = usePdf((state) => state.currentPage);
  const pages = usePdf((state) => state.pdfDocumentProxy.numPages);
  const goTo = useGoToPage();
  const base = useBasePage();
  const zoom = useZoom();
  const findLabel = intl.formatMessage({ id: "reader.find" });
  return (
    <div
      className="eulen-reader-toolbar"
      role="toolbar"
      aria-label={intl.formatMessage({ id: "reader.toolbar.label" }, { title })}
    >
      {mode === "page" ? (
        <div className="eulen-reader-heading">
          {leading}
          <h2 className="eulen-reader-title" dir="auto" title={title}>
            {title}
          </h2>
        </div>
      ) : null}
      <div className="eulen-reader-toolbar-group">
        {mode === "page" ? <ContentsButton quizHref={quizHref} renderLink={renderLink} /> : null}
        <Tooltip label={intl.formatMessage({ id: "reader.previous" })} side="bottom">
          <IconButton
            variant="ghost"
            size="sm"
            label={intl.formatMessage({ id: "reader.previous" })}
            disabled={page <= 1}
            focusableWhenDisabled
            onClick={() => goTo(base() - 1)}
          >
            <ChevronUp strokeWidth={2} />
          </IconButton>
        </Tooltip>
        <PageField />
        <Tooltip label={intl.formatMessage({ id: "reader.next" })} side="bottom">
          <IconButton
            variant="ghost"
            size="sm"
            label={intl.formatMessage({ id: "reader.next" })}
            disabled={page >= pages}
            focusableWhenDisabled
            onClick={() => goTo(base() + 1)}
          >
            <ChevronDown strokeWidth={2} />
          </IconButton>
        </Tooltip>
      </div>
      <div className="eulen-reader-toolbar-group eulen-reader-zoom">
        <Tooltip label={intl.formatMessage({ id: "reader.zoomOut" })} side="bottom">
          <IconButton
            variant="ghost"
            size="sm"
            label={intl.formatMessage({ id: "reader.zoomOut" })}
            disabled={!zoom.canZoomOut}
            focusableWhenDisabled
            onClick={zoom.zoomOut}
          >
            <ZoomOut strokeWidth={2} />
          </IconButton>
        </Tooltip>
        <output className="eulen-reader-zoom-value" aria-live="off">
          {intl.formatMessage({ id: "reader.zoom" }, { zoom: zoom.zoom })}
        </output>
        <Tooltip label={intl.formatMessage({ id: "reader.zoomIn" })} side="bottom">
          <IconButton
            variant="ghost"
            size="sm"
            label={intl.formatMessage({ id: "reader.zoomIn" })}
            disabled={!zoom.canZoomIn}
            focusableWhenDisabled
            onClick={zoom.zoomIn}
          >
            <ZoomIn strokeWidth={2} />
          </IconButton>
        </Tooltip>
      </div>
      <div className="eulen-reader-toolbar-group eulen-reader-toolbar-end">
        <Tooltip label={findLabel} side="bottom">
          <IconButton
            variant="ghost"
            size="sm"
            label={findLabel}
            aria-pressed={findOpen}
            aria-keyshortcuts="Control+F Meta+F"
            onClick={onFind}
          >
            <SearchIcon strokeWidth={2} />
          </IconButton>
        </Tooltip>
        <Dropdown>
          <Tooltip label={intl.formatMessage({ id: "reader.more" })} side="bottom">
            <DropdownTrigger
              variant="ghost"
              size="sm"
              iconOnly
              label={intl.formatMessage({ id: "reader.more" })}
            >
              <Ellipsis strokeWidth={2} />
            </DropdownTrigger>
          </Tooltip>
          <DropdownContent align="end" width="15rem">
            <DropdownItem
              icon={<ZoomIn strokeWidth={2} />}
              onClick={zoom.zoomIn}
              disabled={!zoom.canZoomIn}
            >
              {intl.formatMessage({ id: "reader.zoomIn" })}
            </DropdownItem>
            <DropdownItem
              icon={<ZoomOut strokeWidth={2} />}
              onClick={zoom.zoomOut}
              disabled={!zoom.canZoomOut}
            >
              {intl.formatMessage({ id: "reader.zoomOut" })}
            </DropdownItem>
            <DropdownItem onClick={zoom.fitWidth}>
              {intl.formatMessage({ id: "reader.fitWidth" })}
            </DropdownItem>
            <DropdownItem onClick={zoom.fitPage}>
              {intl.formatMessage({ id: "reader.fitPage" })}
            </DropdownItem>
            {newTabHref === null || newTabHref === undefined ? null : (
              <>
                <DropdownSeparator />
                <DropdownLinkItem
                  href={newTabHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  trailingIcon={
                    <SquareArrowOutUpRight strokeWidth={2} className="eulen-icon-directional" />
                  }
                  aria-description={intl.formatMessage({ id: "reader.link.opensNew" })}
                >
                  {intl.formatMessage({ id: "reader.newTab" })}
                </DropdownLinkItem>
              </>
            )}
          </DropdownContent>
        </Dropdown>
        {mode === "panel" && fullHref !== undefined ? (
          <ButtonLink
            href={fullHref(Math.max(page, 1))}
            {...(renderLink === undefined ? {} : { render: renderLink })}
            variant="outline"
            size="sm"
          >
            {intl.formatMessage({ id: "reader.openFull" })}
          </ButtonLink>
        ) : null}
      </div>
    </div>
  );
}

/** Find in this file: every page's text, searched as the student types; Enter moves on. */
function FindBar({
  onClose,
  setMarks,
  announce,
}: {
  onClose: () => void;
  setMarks: (update: (marks: Marks) => Marks) => void;
  announce: (words: string) => void;
}) {
  const intl = useIntl();
  const { textContent, searchAsync, cancelSearch, isSearching } = useSearch();
  const loadPage = usePdf((state) => state.loadPdfPageProxy);
  const { scrollToHighlightRects, jumpToPage } = usePdfJump();
  const reduced = useReducedMotion();
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<
    { pageNumber: number; matchIndex: number; length: number }[]
  >([]);
  const [current, setCurrent] = useState(0);
  const field = useRef<HTMLInputElement>(null);
  const hasText = textContent.some((page) => page.text.trim().length > 0);

  useEffect(() => field.current?.focus(), []);

  // Searched as the student types, after a pause.
  useEffect(() => {
    const words = query.trim();
    if (words === "") return undefined;
    const timer = setTimeout(() => {
      void searchAsync(words, { limit: 1000, threshold: 1 }).then((results) => {
        const found = results.exactMatches.map((match) => ({
          pageNumber: match.pageNumber,
          matchIndex: match.matchIndex,
          length: match.matchLength ?? words.length,
        }));
        setMatches(found);
        setCurrent(0);
        announce(
          intl.formatMessage(
            { id: "reader.find.status" },
            { total: found.length, current: found.length === 0 ? 0 : 1 },
          ),
        );
      });
    }, 250);
    return () => {
      clearTimeout(timer);
      cancelSearch();
    };
  }, [query, searchAsync, cancelSearch, announce, intl]);

  // The current match, and the others on its page, drawn; the reader moves to it.
  useEffect(() => {
    const match = matches[current];
    if (match === undefined) {
      setMarks((marks) => ({ ...marks, current: [], others: [] }));
      return undefined;
    }
    let cancelled = false;
    void (async () => {
      const page = await loadPage(match.pageNumber);
      const rects = await fractionRects(page, match.pageNumber, match.matchIndex, match.length);
      const neighbours = matches
        .filter((other) => other.pageNumber === match.pageNumber && other !== match)
        .slice(0, DRAWN_MATCHES);
      const others = (
        await Promise.all(
          neighbours.map((other) =>
            fractionRects(page, other.pageNumber, other.matchIndex, other.length),
          ),
        )
      ).flat();
      if (cancelled) return;
      setMarks((marks) => ({ ...marks, current: rects, others }));
      const viewport = page.getViewport({ scale: 1 });
      const first = rects[0];
      const behavior = reduced ? "auto" : "smooth";
      const scrolled =
        first !== undefined &&
        scrollToHighlightRects(
          [
            {
              pageNumber: match.pageNumber,
              top: first.top * viewport.height,
              left: first.left * viewport.width,
              width: first.width * viewport.width,
              height: first.height * viewport.height,
            },
          ],
          "pixels",
          "center",
          0,
          behavior,
        );
      if (!scrolled) jumpToPage(match.pageNumber, { align: "start", behavior });
    })().catch(() => {
      // Its page's text could not be placed: the reader still moves to the page, with nothing marked.
      if (cancelled) return;
      setMarks((marks) => ({ ...marks, current: [], others: [] }));
      jumpToPage(match.pageNumber, { align: "start", behavior: "auto" });
    });
    return () => {
      cancelled = true;
    };
  }, [matches, current, loadPage, scrollToHighlightRects, jumpToPage, setMarks, reduced]);

  const step = (by: number) => {
    if (matches.length === 0) return;
    const next = (current + by + matches.length) % matches.length;
    setCurrent(next);
    announce(
      intl.formatMessage(
        { id: "reader.find.status" },
        { total: matches.length, current: next + 1 },
      ),
    );
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (isComposing(event)) return;
    if (event.key === "Enter" || event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      step(event.key === "ArrowUp" || (event.key === "Enter" && event.shiftKey) ? -1 : 1);
    } else if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
  };

  let status: string;
  if (!hasText) status = intl.formatMessage({ id: "reader.find.noText" });
  else if (query.trim() === "") status = "";
  else if (isSearching) status = intl.formatMessage({ id: "reader.find.searching" });
  else if (matches.length === 0) status = intl.formatMessage({ id: "reader.find.none" });
  else
    status = intl.formatMessage(
      { id: "reader.find.count" },
      { current: current + 1, total: matches.length },
    );

  return (
    <search className="eulen-reader-find">
      <div className="eulen-reader-find-field">
        <SearchIcon strokeWidth={2} aria-hidden="true" className="eulen-reader-find-icon" />
        <input
          ref={field}
          type="search"
          className="eulen-reader-find-input"
          aria-label={intl.formatMessage({ id: "reader.find.label" })}
          value={query}
          disabled={!hasText}
          onChange={(event) => {
            const value = event.currentTarget.value;
            setQuery(value);
            if (value.trim() === "") {
              setMatches([]);
              setCurrent(0);
            }
          }}
          onKeyDown={onKeyDown}
          dir="auto"
          enterKeyHint="search"
        />
        <span className="eulen-reader-find-status">{status}</span>
      </div>
      <Tooltip label={intl.formatMessage({ id: "reader.find.previous" })} side="bottom">
        <IconButton
          variant="ghost"
          size="sm"
          label={intl.formatMessage({ id: "reader.find.previous" })}
          disabled={matches.length === 0}
          focusableWhenDisabled
          onClick={() => step(-1)}
        >
          <ChevronUp strokeWidth={2} />
        </IconButton>
      </Tooltip>
      <Tooltip label={intl.formatMessage({ id: "reader.find.next" })} side="bottom">
        <IconButton
          variant="ghost"
          size="sm"
          label={intl.formatMessage({ id: "reader.find.next" })}
          disabled={matches.length === 0}
          focusableWhenDisabled
          onClick={() => step(1)}
        >
          <ChevronDown strokeWidth={2} />
        </IconButton>
      </Tooltip>
      <Tooltip label={intl.formatMessage({ id: "reader.find.close" })} side="bottom">
        <IconButton
          variant="ghost"
          size="sm"
          label={intl.formatMessage({ id: "reader.find.close" })}
          onClick={onClose}
        >
          <X strokeWidth={2} />
        </IconButton>
      </Tooltip>
    </search>
  );
}

/** Find could not read the file's text: said in the reader's words, with Try again. */
function FindFailure({ retry }: { retry: () => void }) {
  const intl = useIntl();
  return (
    <div className="eulen-reader-find" role="alert">
      <span className="eulen-reader-find-status">
        {intl.formatMessage({ id: "reader.find.failed" })}
      </span>
      <Button variant="outline" size="sm" onClick={retry}>
        {intl.formatMessage({ id: "reader.tryAgain" })}
      </Button>
    </div>
  );
}

function findFailure({ retry }: { retry: () => void }) {
  return <FindFailure retry={retry} />;
}

/** A question a selection can start from, by its messages: what the row says, and what the draft will. */
const QUICK_QUESTIONS = [
  { label: "reader.selection.explain", text: "reader.selection.explain.text" },
  { label: "reader.selection.ideas", text: "reader.selection.ideas.text" },
  { label: "reader.selection.teach", text: "reader.selection.teach.text", skills: TEACH_BACK },
] as const satisfies readonly { label: MessageId; text: MessageId; skills?: Draft["skills"] }[];

/**
 * What can be done with selected text: ask about it, make a flashcard of it, save it to the Library;
 * under More, a question to start from, and copying it with where it came from.
 */
function SelectionBar({
  title,
  onAsk,
  onMakeCard,
  onSave,
}: {
  title: string;
  onAsk?: ReaderViewProps["onAsk"];
  onMakeCard?: ReaderViewProps["onMakeCard"];
  onSave?: ReaderViewProps["onSave"];
}) {
  const intl = useIntl();
  const { selection, getText, clearSelection } = usePdfSelection();
  // Which selection is being saved, or was saved: another selection starts unsaved.
  const [saving, setSaving] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  // The words the More menu was opened on: opening it can clear the page's selection, and its rows act
  // on them all the same.
  const [held, setHeld] = useState<{ page: number; key: string; text: string } | null>(null);
  const ready =
    selection !== null &&
    selection.status === "ready" &&
    (selection.anchor.pageNumber !== selection.focus.pageNumber ||
      selection.anchor.offset !== selection.focus.offset);
  const live = ready
    ? {
        page: Math.min(selection.anchor.pageNumber, selection.focus.pageNumber),
        key: `${selection.anchor.pageNumber}:${selection.anchor.offset}-${selection.focus.pageNumber}:${selection.focus.offset}`,
      }
    : null;
  const selectedText = () =>
    getText({ lineBreaks: "space", ignoreHyphenation: true })?.trim() ?? "";
  const shown = held ?? live;
  if (shown === null) return null;
  const { page, key } = shown;
  const text = () => held?.text ?? selectedText();

  const copy = () => {
    const words = text();
    if (words === "") return;
    const cited = intl.formatMessage(
      { id: "reader.selection.citation" },
      { text: words, title, page: String(page) },
    );
    navigator.clipboard.writeText(cited).then(
      () => {
        cue("success", { emphasis: "subtle" });
        toast({
          id: "reader-copied",
          status: "success",
          title: intl.formatMessage({ id: "reader.selection.copied" }),
        });
      },
      () => {
        toast({
          id: "reader-copied",
          status: "failure",
          title: intl.formatMessage({ id: "reader.selection.copyFailed" }),
        });
      },
    );
  };

  return (
    <fieldset
      className="eulen-reader-selection"
      aria-label={intl.formatMessage({ id: "reader.selection.label" })}
    >
      {onAsk === undefined ? null : (
        <Button
          size="sm"
          leadingIcon={<MessageSquareText strokeWidth={2} />}
          onClick={() => {
            const words = text();
            if (words !== "") onAsk({ text: words, page });
          }}
        >
          {intl.formatMessage({ id: "reader.selection.ask" })}
        </Button>
      )}
      {onMakeCard === undefined ? null : (
        <Button
          variant="outline"
          size="sm"
          leadingIcon={<GalleryVerticalEnd strokeWidth={2} />}
          onClick={() => {
            const words = text();
            if (words !== "") onMakeCard({ text: words, page });
          }}
        >
          {intl.formatMessage({ id: "reader.selection.card" })}
        </Button>
      )}
      {onSave === undefined ? null : (
        <Button
          variant="outline"
          size="sm"
          leadingIcon={
            saved === key ? <BookmarkCheck strokeWidth={2} /> : <Bookmark strokeWidth={2} />
          }
          loading={saving === key}
          loadingLabel={intl.formatMessage({ id: "reader.save.saving" })}
          disabled={saved === key}
          focusableWhenDisabled
          onClick={() => {
            const words = text();
            if (words === "" || saving === key || saved === key) return;
            setSaving(key);
            void onSave({ text: words, page }).then((done) => {
              setSaving(null);
              if (done) setSaved(key);
            });
          }}
        >
          {intl.formatMessage({
            id: saved === key ? "reader.save.done" : "reader.selection.save",
          })}
        </Button>
      )}
      <Dropdown onOpenChange={(open) => setHeld(open ? { page, key, text: text() } : null)}>
        <DropdownTrigger
          variant="ghost"
          size="sm"
          iconOnly
          label={intl.formatMessage({ id: "reader.selection.more" })}
        >
          <Ellipsis strokeWidth={2} />
        </DropdownTrigger>
        <DropdownContent
          side="top"
          align="end"
          width="16rem"
          finalFocus={() => (live === null ? readerPages() : true)}
        >
          {onAsk === undefined ? null : (
            <>
              {QUICK_QUESTIONS.map(({ label, text: question, ...rest }) => (
                <DropdownItem
                  key={label}
                  icon={<MessageSquareText strokeWidth={2} />}
                  onClick={() => {
                    const words = text();
                    if (words !== "")
                      onAsk(
                        { text: words, page },
                        { text: intl.formatMessage({ id: question }), ...rest },
                      );
                  }}
                >
                  {intl.formatMessage({ id: label })}
                </DropdownItem>
              ))}
              <DropdownSeparator />
            </>
          )}
          <DropdownItem icon={<Copy strokeWidth={2} />} onClick={copy}>
            {intl.formatMessage({ id: "reader.selection.copy" })}
          </DropdownItem>
        </DropdownContent>
      </Dropdown>
      <Tooltip label={intl.formatMessage({ id: "reader.selection.clear" })} side="top">
        <IconButton
          variant="ghost"
          size="sm"
          label={intl.formatMessage({ id: "reader.selection.clear" })}
          onClick={() => {
            clearSelection();
            document.getSelection()?.removeAllRanges();
          }}
        >
          <X strokeWidth={2} />
        </IconButton>
      </Tooltip>
    </fieldset>
  );
}

/** The reader inside Lector's root: the toolbar, find, the pages, and the selection's actions. */
function ReaderBody({
  title,
  mode,
  target,
  onPageChange,
  onSave,
  onAsk,
  onMakeCard,
  fullHref,
  newTabHref,
  quizHref,
  renderLink,
  leading,
  initialPage,
}: Omit<ReaderViewProps, "data" | "onFailed">) {
  const intl = useIntl();
  const [marks, setMarksState] = useState<Marks>(NO_MARKS);
  const setMarks = useCallback((update: (marks: Marks) => Marks) => setMarksState(update), []);
  const [announcement, setAnnouncement] = useState("");
  const announce = useCallback((words: string) => setAnnouncement(words), []);
  const [findOpen, setFindOpen] = useState(false);
  const [fit, setFit] = useState<Fit>("width");
  const headingRef = useRef<number | null>(null);
  const fitting = useMemo(() => ({ fit, setFit }), [fit]);
  const frame = useRef<HTMLDivElement>(null);
  const pagesLabelId = useId();
  useOpenAt(initialPage);
  usePassage(target, setMarks, announce);

  const closeFind = useCallback(() => {
    setFindOpen(false);
    setMarks((current) => ({ ...current, current: [], others: [] }));
    frame.current?.querySelector<HTMLElement>(".eulen-reader-pages")?.focus();
  }, [setMarks]);

  // Find in this file answers Ctrl+F / ⌘F: the browser's own find cannot see pages not drawn yet. On
  // the reader's page, anywhere on it; beside a conversation, only while focus is in the reader.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.key.toLowerCase() !== "f")
        return;
      if (mode === "panel" && !frame.current?.contains(document.activeElement)) return;
      event.preventDefault();
      setFindOpen(true);
      frame.current?.querySelector<HTMLInputElement>(".eulen-reader-find-input")?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode]);

  const linkService = useMemo(() => new ReaderLinkService(), []);

  // A link PDF.js draws over a page is an empty anchor: it is named here, as it appears, by where it
  // leads (the address, or the page), since the words under it are in the text layer, not in it.
  useEffect(() => {
    const root = frame.current;
    if (root === null) return undefined;
    const name = () => {
      for (const link of root.querySelectorAll<HTMLAnchorElement>(".annotationLayer a")) {
        if (link.hasAttribute("aria-label")) continue;
        const href = link.getAttribute("href") ?? "";
        const page = /^#page=(\d+)$/.exec(href)?.[1];
        if (page !== undefined) {
          link.setAttribute(
            "aria-label",
            intl.formatMessage({ id: "reader.link.page" }, { page: Number(page) }),
          );
        } else if (/^(?:https?|mailto):/i.test(href)) {
          link.setAttribute(
            "aria-label",
            intl.formatMessage({ id: "reader.link.web" }, { address: href }),
          );
        } else {
          link.setAttribute("aria-hidden", "true");
          link.tabIndex = -1;
        }
      }
    };
    name();
    const observer = new MutationObserver(name);
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [intl]);

  return (
    <HeadingContext value={headingRef}>
      <FitContext value={fitting}>
        <FitKeeper />
        <div ref={frame} className="eulen-reader" data-mode={mode}>
          <Toolbar
            leading={leading}
            title={title}
            mode={mode}
            findOpen={findOpen}
            onFind={() => (findOpen ? closeFind() : setFindOpen(true))}
            fullHref={fullHref}
            newTabHref={newTabHref}
            quizHref={quizHref}
            renderLink={renderLink}
          />
          {findOpen ? (
            <Search
              errorFallback={findFailure}
              loading={
                <output className="eulen-reader-find">
                  <span className="eulen-reader-find-status">
                    {intl.formatMessage({ id: "reader.find.searching" })}
                  </span>
                </output>
              }
            >
              <FindBar onClose={closeFind} setMarks={setMarks} announce={announce} />
            </Search>
          ) : null}
          <span id={pagesLabelId} className="eulen-visually-hidden">
            {title}
          </span>
          <MarksContext value={marks}>
            <PDFLinkServiceContext value={linkService}>
              {/* The pages keep the file's own geometry: they never mirror (CLAUDE.md §5). */}
              <Pages
                className="eulen-reader-pages"
                dir="ltr"
                tabIndex={0}
                aria-labelledby={pagesLabelId}
                gap={remToPx(1)}
                virtualizerOptions={{ overscan: 2 }}
              >
                <Page className="eulen-reader-page">
                  <CustomLayer>{(pageNumber) => <PageLabel page={pageNumber} />}</CustomLayer>
                  <CanvasLayer className="eulen-reader-canvas" aria-hidden="true" />
                  <TextLayer className="eulen-reader-text textLayer" />
                  <AnnotationLayer
                    className="eulen-reader-annotations"
                    renderForms={false}
                    externalLinksEnabled
                  />
                  <CustomLayer>{(pageNumber) => <PageMarks page={pageNumber} />}</CustomLayer>
                </Page>
              </Pages>
            </PDFLinkServiceContext>
          </MarksContext>
          <SelectionBar title={title} onAsk={onAsk} onMakeCard={onMakeCard} onSave={onSave} />
          <PageReporter onPageChange={onPageChange} />
          <output className="eulen-visually-hidden">{announcement}</output>
        </div>
      </FitContext>
    </HeadingContext>
  );
}

function Opening() {
  const intl = useIntl();
  return (
    <div className="eulen-reader-opening">
      <Placeholder variant="block" ratio={1.3} />
      <output className="eulen-visually-hidden">
        {intl.formatMessage({ id: "reader.opening" })}
      </output>
    </div>
  );
}

/**
 * The PDF viewer (components/Reader.md; 35-reader.md §4): Lector over PDF.js, loaded on demand with its own
 * words. The caller fetches the file and shows every state before it opens; this shows the file.
 */
export default function ReaderView({ data, initialPage, onFailed, ...props }: ReaderViewProps) {
  // PDF.js takes the bytes it is given to its worker; it gets a copy, so the caller's stay whole. Each
  // document has its own worker, ended when the document is.
  const source = useMemo(() => new Uint8Array(data.slice(0)), [data]);
  const [own] = useState(documentWorker);
  useEffect(() => own.end, [own]);
  const options = useMemo(() => ({ ...DOCUMENT_OPTIONS, worker: own.worker }), [own]);
  const failed = useEffectEvent((failure: ReaderFailure) => onFailed(failure));
  return (
    <ReaderI18n>
      <Root
        className="eulen-reader-root"
        source={source}
        documentOptions={options}
        progressive
        initialPage={initialPage}
        isZoomFitWidth={false}
        zoomOptions={ZOOM_LIMITS}
        loader={<Opening />}
        onError={({ error, phase }) => failed(failureOf(error, phase))}
      >
        <ReaderBody {...props} initialPage={initialPage} />
      </Root>
    </ReaderI18n>
  );
}
