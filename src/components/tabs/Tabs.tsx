import { Tabs as BaseTabs } from "@base-ui/react/tabs";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  type HTMLAttributes,
  type MouseEvent,
  type ReactNode,
  type Ref,
  createContext,
  use,
  useCallback,
  useEffect,
  useState,
} from "react";
import { useIntl } from "react-intl";
import { lengthToPx } from "../../lib/layout/scale";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { cue, soundInput } from "../../lib/sound/sound";
import { IconButton } from "../button";
import "./tabs.css";

/**
 * Tabs: views of the same content, switched without leaving the page (docs/design/components/Tabs.md).
 * Built on Base UI Tabs (the WAI-ARIA tabs pattern: tablist, tab and tabpanel linked to each other,
 * arrow keys that follow the reading direction, Home and End). An indicator glides to the active tab
 * on motion.toggle; a list too long for its space scrolls, with buttons at the edges, and keeps the
 * active tab in view.
 */

export const TABS_VARIANTS = ["segmented", "line"] as const;

/** `segmented`: tabs on a pale capsule, the active one raised on a pill; `line`: a line under the active tab. */
export type TabsVariant = (typeof TABS_VARIANTS)[number];

export const TABS_SIZES = ["sm", "md", "lg"] as const;

/** Tabs drawn 1.5, 1.75 and 2.5 rem tall in a capsule of 2, 2.25 and 3 rem (the buttons' heights). */
export type TabsSize = (typeof TABS_SIZES)[number];

export type TabsOrientation = "horizontal" | "vertical";

export type TabsChangeDetails = BaseTabs.Root.ChangeEventDetails;

interface TabsLook {
  variant: TabsVariant;
  size: TabsSize;
  orientation: TabsOrientation;
}

const TabsContext = createContext<TabsLook>({
  variant: "segmented",
  size: "md",
  orientation: "horizontal",
});

export interface TabsProps extends Omit<
  BaseTabs.Root.Props,
  "className" | "value" | "defaultValue" | "onValueChange" | "orientation"
> {
  /** The active tab, when the page holds it. */
  value?: string;
  /** The tab active at first, when the tabs hold it themselves. The first enabled tab by default. */
  defaultValue?: string;
  /** Every change the student makes, and the tabs' own choice when the active tab goes away. */
  onValueChange?: (value: string, details: TabsChangeDetails) => void;
  /** Default `segmented`. */
  variant?: TabsVariant;
  /** Default `md`. */
  size?: TabsSize;
  /** `horizontal` (default) or `vertical`, which stacks the tabs beside their panel. */
  orientation?: TabsOrientation;
  className?: string;
}

/** Which way the choice moved, in the tabs' own order: forward is toward the end of the list. */
function moveDirection(event: Event | undefined): "forward" | "back" | undefined {
  const tab = event?.target instanceof Element ? event.target.closest('[role="tab"]') : null;
  const list = tab?.closest('[role="tablist"]');
  if (!tab || !list) return undefined;
  const tabs = [...list.querySelectorAll('[role="tab"]')];
  const next = tabs.indexOf(tab);
  const previous = tabs.findIndex((item) => item.getAttribute("aria-selected") === "true");
  if (next < 0 || previous < 0 || next === previous) return undefined;
  return next > previous ? "forward" : "back";
}

/** Groups the tabs with their panels. */
export function Tabs({
  variant = "segmented",
  size = "md",
  orientation = "horizontal",
  className,
  onValueChange,
  ...props
}: TabsProps) {
  return (
    <TabsContext value={{ variant, size, orientation }}>
      <BaseTabs.Root
        {...props}
        orientation={orientation}
        data-variant={variant}
        data-size={size}
        className={["eulen-tabs", className].filter(Boolean).join(" ")}
        onValueChange={(value: string, details) => {
          const direction = moveDirection(details.event);
          onValueChange?.(value, details);
          // Only a tab the student chose sounds; Base UI's own fallbacks (a tab removed or disabled) are silent.
          if (details.reason === "none" && !details.isCanceled) {
            cue("select", direction === undefined ? {} : { direction });
          }
        }}
      />
    </TabsContext>
  );
}

/** Whether the row hides tabs past its start or its end edge. */
interface Edges {
  start: boolean;
  end: boolean;
}

/** Where a row's scroll stands, in its reading direction. Only a horizontal list scrolls (tabs.css). */
function measure(list: HTMLElement) {
  // In a right-to-left list, scrollLeft runs from 0 at the start toward negative values.
  return {
    offset: Math.abs(list.scrollLeft),
    client: list.clientWidth,
    size: list.scrollWidth,
  };
}

/** The edges that hide tabs; a list that is not given (a vertical one, which never scrolls) hides none. */
function useOverflow(list: HTMLElement | null): Edges {
  const [edges, setEdges] = useState<Edges>({ start: false, end: false });
  useEffect(() => {
    if (!list) return undefined;
    const read = () => {
      const { offset, client, size } = measure(list);
      const next = { start: offset > 1, end: offset + client < size - 1 };
      setEdges((current) =>
        current.start === next.start && current.end === next.end ? current : next,
      );
    };
    read();
    list.addEventListener("scroll", read, { passive: true });
    const resize = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(read);
    resize?.observe(list);
    // Tabs added, removed or renamed change what the list holds without resizing the list.
    const content =
      typeof MutationObserver === "undefined" ? undefined : new MutationObserver(read);
    content?.observe(list, { childList: true, subtree: true, characterData: true });
    return () => {
      list.removeEventListener("scroll", read);
      resize?.disconnect();
      content?.disconnect();
    };
  }, [list]);
  return list ? edges : { start: false, end: false };
}

/** Scrolls the list itself (never the page, as scrollIntoView could) so the tab is fully in view. */
function reveal(list: HTMLElement, tab: HTMLElement, smooth: boolean) {
  const { client, size } = measure(list);
  if (size <= client + 1) return;
  const listBox = list.getBoundingClientRect();
  const tabBox = tab.getBoundingClientRect();
  const before = tabBox.left - listBox.left;
  const after = tabBox.right - listBox.right;
  // Room beyond the tab for the scroll button at that edge, so the tab never sits under it.
  const room = lengthToPx(getComputedStyle(list).getPropertyValue("--tabs-edge-room"));
  let delta = 0;
  if (before < room) delta = before - room;
  else if (after > -room) delta = after + room;
  if (Math.abs(delta) < 1) return;
  list.scrollBy({ left: delta, behavior: smooth ? "smooth" : "instant" });
}

export interface TabsListProps extends Omit<BaseTabs.List.Props, "className" | "children"> {
  /** Names the set of tabs for assistive technology, for example "Period". */
  "aria-label"?: string;
  /**
   * Whether moving focus with the arrow keys also opens that tab. On by default, when panels show at
   * once; turn it off where opening a tab starts slow work, so the student moves first and opens with
   * Enter or Space.
   */
  activateOnFocus?: boolean;
  className?: string;
  children: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

/** The row (or column) of tabs, with its indicator and, when it overflows, its scroll buttons. */
export function TabsList({
  activateOnFocus = true,
  className,
  children,
  ref,
  ...props
}: TabsListProps) {
  const intl = useIntl();
  const { variant, orientation } = use(TabsContext);
  // A horizontal row scrolls when it overflows; a vertical list grows with its tabs.
  const scrolls = orientation === "horizontal";
  const reduced = useReducedMotion();
  const [list, setList] = useState<HTMLDivElement | null>(null);
  const edges = useOverflow(scrolls ? list : null);

  const attach = useCallback(
    (node: HTMLDivElement | null) => {
      setList(node);
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  // The active tab stays in view: at once when the list first draws or its size changes, smoothly
  // when the choice moves.
  useEffect(() => {
    if (!list || !scrolls) return undefined;
    const show = (smooth: boolean) => {
      const active = list.querySelector<HTMLElement>(".eulen-tab[data-active]");
      if (active) reveal(list, active, smooth && !reduced);
    };
    show(false);
    const chosen = new MutationObserver(() => show(true));
    chosen.observe(list, { subtree: true, attributes: true, attributeFilter: ["data-active"] });
    // New labels (another language) or a new size move the tabs: the active one is put back in view.
    const relaid = new MutationObserver(() => show(false));
    relaid.observe(list, { subtree: true, childList: true, characterData: true });
    const resized =
      typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(() => show(false));
    resized?.observe(list);
    // A tab grows when its font arrives or its text size changes, without the list changing size.
    for (const tab of list.querySelectorAll(".eulen-tab")) resized?.observe(tab);
    return () => {
      chosen.disconnect();
      relaid.disconnect();
      resized?.disconnect();
    };
  }, [list, scrolls, reduced]);

  const scroll = (toward: "start" | "end", event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    if (!list) return;
    const rtl = getComputedStyle(list).direction === "rtl";
    const { client } = measure(list);
    const distance = client * 0.75 * (toward === "end" ? 1 : -1) * (rtl ? -1 : 1);
    list.scrollBy({ left: distance, behavior: reduced ? "instant" : "smooth" });
    cue("navigate", {
      input: soundInput(event),
      emphasis: "subtle",
      direction: toward === "end" ? "forward" : "back",
    });
  };

  const scrollButton = (edge: "start" | "end") => {
    const labelId = edge === "start" ? "tabs.scroll.back" : "tabs.scroll.forward";
    // Chevrons point toward their edge, so they mirror with the list in Arabic (tabs.css).
    const Icon = edge === "start" ? ChevronLeft : ChevronRight;
    return (
      <IconButton
        variant="ghost"
        size="xs"
        // The arrow keys reach every tab, so the scroll buttons are for the pointer and touch only.
        tabIndex={-1}
        label={intl.formatMessage({ id: labelId })}
        className="eulen-tabs-scroll"
        data-edge={edge}
        onClick={(event) => scroll(edge, event)}
      >
        <Icon className="eulen-tabs-scroll-icon" />
      </IconButton>
    );
  };

  return (
    <div
      className="eulen-tabs-bar"
      data-variant={variant}
      data-overflow-start={edges.start ? "" : undefined}
      data-overflow-end={edges.end ? "" : undefined}
    >
      <BaseTabs.List
        {...props}
        ref={attach}
        activateOnFocus={activateOnFocus}
        className={["eulen-tabs-list", className].filter(Boolean).join(" ")}
      >
        {children}
        <BaseTabs.Indicator
          className="eulen-tabs-indicator"
          data-variant={variant}
          data-reduced-motion={reduced ? "" : undefined}
        />
      </BaseTabs.List>
      {edges.start ? scrollButton("start") : null}
      {edges.end ? scrollButton("end") : null}
    </div>
  );
}

export interface TabsTabProps extends Omit<BaseTabs.Tab.Props, "className" | "value" | "children"> {
  value: string;
  /** A decorative icon before the label. A directional icon (an arrow) mirrors in Arabic; pass it `className="eulen-tab-icon-directional"`. */
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** One tab. Its label is its accessible name; a disabled tab stays reachable so its reason can be read. */
export function TabsTab({ icon, className, children, ...props }: TabsTabProps) {
  return (
    <BaseTabs.Tab {...props} className={["eulen-tab", className].filter(Boolean).join(" ")}>
      {icon ? (
        <span className="eulen-tab-icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      {children}
    </BaseTabs.Tab>
  );
}

/** A hairline between groups of tabs. Decorative: the keyboard and screen readers skip it. */
export function TabsSeparator({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      {...props}
      role="presentation"
      aria-hidden="true"
      className={["eulen-tabs-separator", className].filter(Boolean).join(" ")}
    />
  );
}

export interface TabsPanelProps extends Omit<BaseTabs.Panel.Props, "className" | "value"> {
  value: string;
  className?: string;
}

/** The view a tab shows. It is a focus stop of its own, so the keyboard reaches its content next. */
export function TabsPanel({ className, ...props }: TabsPanelProps) {
  return (
    <BaseTabs.Panel
      {...props}
      className={["eulen-tabs-panel", className].filter(Boolean).join(" ")}
    />
  );
}
