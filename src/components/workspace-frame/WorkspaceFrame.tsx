import { PanelLeft, X } from "lucide-react";
import {
  lazy,
  type ReactNode,
  Suspense,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useIntl } from "react-intl";
import { useInlineSizeRem, useMediaQuery } from "../../lib/layout/media";
import { minViewportWidth, PANEL_BESIDE_REM } from "../../lib/layout/scale";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { cue } from "../../lib/sound/sound";
import { IconButton } from "../button";
import { Tooltip } from "../tooltip";
import "./workspace-frame.css";

/**
 * The sheets load with the first narrow layout or the first source opened beside a narrow one, not
 * with the frame: a wide screen with no source open never needs their drawer, scroll lock or portal
 * (FRONTEND_TECH_STACK.md §8.1 D, the first signed-in page's JavaScript).
 */
const loadSheet = () => import("../sheet");
const Sheet = lazy(async () => ({ default: (await loadSheet()).Sheet }));

/** The rail sits beside the content from this width, in rem (20-chat.md §4.1, C1). */
const RAIL_BESIDE_REM = 64;
/** How long the pointer may be away from a rail shown on hover before it goes, in ms. */
const PEEK_LEAVE_MS = 250;
/** The longest a leaving rail is waited for, should its transition never report its end, in ms. */
const RAIL_LEAVE_MS = 400;

/** How the rail is shown where it sits at the content's start: in its column, or over the content. */
type RailMode = "beside" | "peek";

/**
 * The rail leaving as it came (components/WorkspaceFrame.md §Motion): when it stops being shown it is
 * kept for the length of its transition, marked as leaving, and then taken out of the page, so going
 * is the same motion as coming, run backwards. With reduced motion it goes at once.
 */
function useLeavingRail(mode: RailMode | null, reduced: boolean) {
  const [held, setHeld] = useState<RailMode | null>(mode);
  // Drawn with the page, the rail is simply there; shown later, it arrives.
  const [arriving, setArriving] = useState(false);
  const timer = useRef<number | null>(null);
  const done = useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    setHeld(null);
  }, []);
  // What is shown now is what would be held next; nothing is held with reduced motion.
  if (mode !== null && held !== mode) {
    setHeld(mode);
    setArriving(true);
  }
  if (mode === null && held !== null && reduced) setHeld(null);
  const leaving = mode === null && held !== null;
  useEffect(() => {
    if (!leaving) return undefined;
    timer.current = window.setTimeout(done, RAIL_LEAVE_MS);
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = null;
    };
  }, [leaving, done]);
  return { mode: mode ?? held, leaving, arriving, done };
}

/**
 * The collapsed rail, shown over the content while the pointer is at the workspace's starting edge or
 * on the rail itself (components/WorkspaceFrame.md, "The rail, collapsed"). It stays while a menu
 * opened from it is open or something in it is being typed, so neither is pulled from under the
 * student, and goes a moment after the pointer leaves.
 */
function usePeek(enabled: boolean) {
  const [peek, setPeek] = useState(false);
  const rail = useRef<HTMLDivElement>(null);
  const inside = useRef(false);
  const timer = useRef<number | null>(null);
  const cancel = useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
  }, []);
  const settle = useCallback(() => {
    cancel();
    timer.current = window.setTimeout(function check() {
      timer.current = null;
      if (inside.current) return;
      const held =
        rail.current?.querySelector("[data-popup-open], [aria-expanded='true']") != null ||
        (document.activeElement instanceof HTMLElement &&
          rail.current?.contains(document.activeElement) === true &&
          document.activeElement.matches("input, textarea"));
      if (held) timer.current = window.setTimeout(check, PEEK_LEAVE_MS);
      else setPeek(false);
    }, PEEK_LEAVE_MS);
  }, [cancel]);
  const enter = useCallback(() => {
    inside.current = true;
    cancel();
    setPeek(true);
  }, [cancel]);
  const leave = useCallback(() => {
    inside.current = false;
    settle();
  }, [settle]);
  useEffect(() => cancel, [cancel]);
  // No longer collapsed beside the content: nothing is left to show on hover.
  if (!enabled && peek) setPeek(false);
  const shown = enabled && peek;
  // While it is shown, where the pointer is decides, wherever it came from: over the rail, the edge or
  // the corner's button it stays; anywhere else, or out of the window, it starts to go. A browser need
  // not report the pointer entering a rail that appeared under it, so entering and leaving the rail
  // itself are not what is listened for.
  useEffect(() => {
    if (!shown) return undefined;
    const move = (event: PointerEvent) => {
      const over =
        event.target instanceof Element && event.target.closest("[data-rail-zone]") !== null;
      if (over === inside.current) return;
      if (over) enter();
      else leave();
    };
    const out = () => {
      if (inside.current) leave();
    };
    window.addEventListener("pointermove", move);
    document.documentElement.addEventListener("pointerleave", out);
    return () => {
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", out);
    };
  }, [shown, enter, leave]);
  return { peek: shown, rail, enter, end: () => setPeek(false) };
}

/** What opens beside the conversation: one source at a time (`SourcePanel`). */
export interface WorkspacePanel {
  /** Changes when a different thing is opened, so focus moves to it again. */
  key: string;
  /** What it is, in a word ("Source"): the bar's words, in line with the conversation's own bar. */
  label: string;
  /** The source's title: heads the content, under the bar, and names the panel beside the conversation. */
  title: string;
  content: ReactNode;
  /** Closes it (Back does too, through the address, `?source=`). */
  onClose: () => void;
}

export interface WorkspaceFrameProps {
  /** Whether the workspace is the whole page, as in the app: the page itself then never scrolls. */
  fillsWindow?: boolean;
  /** "Skip to content", first in the tab order. */
  skipLink?: ReactNode;
  /** The `Rail`. Beside the content from 64 rem; in a sheet from the inline start below. */
  rail: ReactNode;
  /** Whether the rail's sheet is open, in narrow space. The rail's choices close it. */
  railOpen: boolean;
  onRailOpenChange: (open: boolean) => void;
  /**
   * Whether the rail is collapsed where it would sit beside the content: it is then gone entirely, and
   * shown over the content while the pointer is at the starting edge. Default: not collapsed.
   */
  railCollapsed?: boolean | undefined;
  /** The corner's button was pressed beside the content: collapse the rail, or bring it back. */
  onRailCollapsedChange?: ((collapsed: boolean) => void) | undefined;
  /** The `ThreadHeader`. In narrow space it sits in the bar, between the rail's button and New chat. */
  header: ReactNode;
  /** New chat for the narrow bar's end (the rail holds it beside the content). */
  newChat?: ReactNode;
  /** A source opened beside the conversation, or null. */
  panel?: WorkspacePanel | null | undefined;
  /** What floats in the bottom inline-end corner: announcements. */
  corner?: ReactNode;
  /**
   * Something in the rail wants attention ("3 new notifications"): in narrow space, where the rail is a
   * sheet, its button carries a dot and this as its description. Undefined when nothing does.
   */
  railNotice?: string | undefined;
  /** The conversation and its dock (`WorkspaceDock`). */
  children: ReactNode;
}

/**
 * The signed-in workspace's columns (components/WorkspaceFrame.md, 20-chat.md §4): the rail at the
 * inline start, the content, and a source beside it at the inline end; the space decides, not the
 * device. Beside the content from 64 rem the rail lies flat behind a hairline, and can be collapsed:
 * it is then gone, and shown over the content while the pointer is at the starting edge. Below 64 rem
 * it opens as a sheet. One button in the top starting corner, always there, opens and closes it in
 * every layout; the bar holds the header and, in narrow space, New chat. A source opens beside the
 * conversation from 88 rem (taking its width on `motion.resize`), and as a sheet below. In Arabic the
 * whole composition mirrors. Focus moves to an opened source's heading and returns to what opened it.
 */
export function WorkspaceFrame({
  fillsWindow = false,
  skipLink,
  rail,
  railOpen,
  onRailOpenChange,
  railCollapsed = false,
  onRailCollapsedChange,
  header,
  newChat,
  panel,
  corner,
  railNotice,
  children,
}: WorkspaceFrameProps) {
  const intl = useIntl();
  const reduced = useReducedMotion();
  // The space the frame is given decides: its own width, which in the app is the viewport's. Until
  // it is measured (or where nothing can measure it), the viewport's width stands in.
  const frame = useRef<HTMLDivElement>(null);
  const width = useInlineSizeRem(frame);
  const railBesideViewport = useMediaQuery(minViewportWidth(RAIL_BESIDE_REM), true);
  const panelBesideViewport = useMediaQuery(minViewportWidth(PANEL_BESIDE_REM), true);
  const railBeside = width === null ? railBesideViewport : width >= RAIL_BESIDE_REM;
  const panelBeside = width === null ? panelBesideViewport : width >= PANEL_BESIDE_REM;
  const panelHeadingId = useId();
  const railButton = useRef<HTMLButtonElement>(null);
  const panelHeading = useRef<HTMLHeadingElement>(null);

  // Said on the root, once, rather than found from there by `:has()`, which the browser would check again
  // as the page changes.
  useLayoutEffect(() => {
    if (!fillsWindow) return undefined;
    const root = document.documentElement;
    root.setAttribute("data-workspace", "");
    return () => root.removeAttribute("data-workspace");
  }, [fillsWindow]);

  // The rail's sheet has no place beside the content: it closes when the space grows. Its button
  // leaves with it, so focus that was in the sheet goes to the rail's current item beside the
  // content rather than to the page.
  useEffect(() => {
    if (!railBeside || !railOpen) return;
    const hadFocus = document.activeElement?.closest(".eulen-sheet") != null;
    onRailOpenChange(false);
    if (!hadFocus) return;
    requestAnimationFrame(() => {
      const column = frame.current?.querySelector<HTMLElement>(".eulen-workspace-rail");
      const target =
        column?.querySelector<HTMLElement>('[aria-current="page"]') ??
        column?.querySelector<HTMLElement>("a, button");
      target?.focus();
    });
  }, [railBeside, railOpen, onRailOpenChange]);

  // An opened source takes focus at its heading; closing it gives focus back to what opened it.
  const opener = useRef<HTMLElement | null>(null);
  const panelKey = panel?.key ?? null;
  const shownKey = useRef<string | null>(null);
  useLayoutEffect(() => {
    const before = shownKey.current;
    shownKey.current = panelKey;
    if (panelKey !== null && panelKey !== before) {
      if (before === null && document.activeElement instanceof HTMLElement) {
        opener.current = document.activeElement;
      }
      // In a sheet it takes focus as the sheet opens (`initialFocus`).
      if (panelBeside) panelHeading.current?.focus();
    } else if (panelKey === null && before !== null) {
      const back = opener.current;
      opener.current = null;
      if (back?.isConnected) back.focus();
    }
  }, [panelKey, panelBeside]);

  // In narrow space the rail's sheet is a press away: its code is fetched now, so it opens at once.
  useEffect(() => {
    if (!railBeside) void loadSheet();
  }, [railBeside]);

  const panelInline = panel && panelBeside;
  // The title under the bar, then the source: the same beside the conversation and in a sheet.
  const panelContent = panel ? (
    <div className="eulen-workspace-panel-content">
      <h2
        ref={panelHeading}
        id={panelHeadingId}
        className="eulen-workspace-panel-title"
        tabIndex={-1}
      >
        {/* In its own direction, at the panel's own edge, in line with what is under it. */}
        <bdi dir="auto">{panel.title}</bdi>
      </h2>
      {panel.content}
    </div>
  ) : null;
  const railLabel = intl.formatMessage({ id: "rail.open" });
  const collapsed = railBeside && railCollapsed;
  const hover = useMediaQuery("(hover: hover) and (pointer: fine)", false);
  const { peek, rail: peekRail, enter, end } = usePeek(collapsed && hover);
  // The corner's button: the rail's state said in its name and `aria-expanded`, the same in every layout.
  const shown = railBeside ? !collapsed : railOpen;
  // The rail at the content's start, coming and going by the same motion.
  const leavingRail = useLeavingRail(
    !railBeside ? null : !collapsed ? "beside" : peek ? "peek" : null,
    reduced,
  );
  const toggleLabel = intl.formatMessage({ id: shown ? "rail.collapse" : "rail.expand" });

  return (
    <div
      ref={frame}
      className="eulen-workspace"
      data-rail={!railBeside ? "sheet" : collapsed ? "collapsed" : "beside"}
      data-panel={panelInline ? "open" : undefined}
      data-reduced-motion={reduced ? "" : undefined}
    >
      {skipLink}
      <Tooltip label={toggleLabel} side="bottom">
        <IconButton
          ref={railButton}
          variant="ghost"
          label={toggleLabel}
          aria-expanded={shown}
          aria-haspopup={railBeside ? undefined : "dialog"}
          aria-description={shown ? undefined : railNotice}
          className="eulen-workspace-rail-button"
          data-rail-zone=""
          onPointerEnter={collapsed ? enter : undefined}
          onClick={(event) => {
            if (railBeside) {
              end();
              onRailCollapsedChange?.(!collapsed);
              return;
            }
            // The sheet's own `open` cue stands for this press.
            event.preventDefault();
            onRailOpenChange(true);
          }}
        >
          <PanelLeft strokeWidth={2} />
          {shown || railNotice === undefined ? null : <span className="eulen-workspace-rail-dot" />}
        </IconButton>
      </Tooltip>
      {!railBeside ? (
        <Suspense fallback={null}>
          <Sheet
            open={railOpen}
            onOpenChange={onRailOpenChange}
            side="start"
            title={railLabel}
            hideTitle
            width="20rem"
            finalFocus={railButton}
          >
            {rail}
          </Sheet>
        </Suspense>
      ) : (
        <>
          {/* The starting edge: the pointer resting there brings the rail over the content. */}
          {collapsed && hover ? (
            <div className="eulen-workspace-edge" data-rail-zone="" onPointerEnter={enter} />
          ) : null}
          {leavingRail.mode === null ? null : (
            <div
              ref={peekRail}
              // Keyed by how it is shown: a rail pinned open while it was over the content is drawn anew
              // in its column, where it arrives as it would from collapsed.
              key={leavingRail.mode}
              className="eulen-workspace-rail"
              data-peek={leavingRail.mode === "peek" ? "" : undefined}
              data-arriving={leavingRail.arriving ? "" : undefined}
              data-leaving={leavingRail.leaving ? "" : undefined}
              // Leaving, nothing in it can be reached.
              inert={leavingRail.leaving}
              data-rail-zone={leavingRail.leaving ? undefined : ""}
              onTransitionEnd={(event) => {
                if (
                  leavingRail.leaving &&
                  event.target === event.currentTarget &&
                  event.propertyName === "opacity"
                ) {
                  leavingRail.done();
                }
              }}
            >
              {rail}
            </div>
          )}
        </>
      )}
      <div className="eulen-workspace-content">
        <header className="eulen-workspace-bar">
          {header}
          {railBeside || !newChat ? null : <div className="eulen-workspace-new">{newChat}</div>}
        </header>
        <main className="eulen-workspace-main" id="main" tabIndex={-1}>
          {children}
        </main>
      </div>
      {panelInline ? (
        <aside className="eulen-workspace-panel" aria-labelledby={panelHeadingId}>
          <div className="eulen-workspace-panel-header">
            <p className="eulen-workspace-panel-label">{panel.label}</p>
            <Tooltip label={intl.formatMessage({ id: "panel.close" })} side="bottom">
              <IconButton
                variant="ghost"
                size="sm"
                label={intl.formatMessage({ id: "panel.close" })}
                onClick={(event) => {
                  event.preventDefault();
                  cue("close", { emphasis: "subtle" });
                  panel.onClose();
                }}
              >
                <X strokeWidth={2} />
              </IconButton>
            </Tooltip>
          </div>
          <div className="eulen-workspace-panel-body">{panelContent}</div>
        </aside>
      ) : null}
      {panel && !panelBeside ? (
        <Suspense fallback={null}>
          <Sheet
            open
            onOpenChange={(open) => {
              if (!open) panel.onClose();
            }}
            side="end"
            title={panel.label}
            initialFocus={panelHeading}
            closeLabel={intl.formatMessage({ id: "panel.close" })}
            width="26rem"
          >
            {panelContent}
          </Sheet>
        </Suspense>
      ) : null}
      {corner ? <div className="eulen-workspace-corner">{corner}</div> : null}
    </div>
  );
}

/**
 * The conversation's foot: holds the Composer in the conversation's column, floating on the one
 * elevation, with the conversation scrolling in the space above it, so nothing is ever hidden behind
 * it (20-chat.md §4.2). A note under it (the usage hint) sits in the same column.
 */
export function WorkspaceDock({ children }: { children: ReactNode }) {
  return (
    <div className="eulen-workspace-dock">
      <div className="eulen-workspace-dock-column">{children}</div>
    </div>
  );
}
