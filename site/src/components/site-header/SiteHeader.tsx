import { ChevronDown, Menu } from "lucide-react";
import { frame } from "motion";
import { useLocation } from "@tanstack/react-router";
import {
  type MouseEvent,
  type PointerEvent,
  type RefObject,
  useEffect,
  useId,
  useReducer,
  useRef,
  useState,
} from "react";
import { buttonAttributes } from "../../../../src/components/button/Button";
import { EulenMark, EulenWordmark } from "../../../../src/components/brand";
import "../../../../src/components/button/button.css";
import "../../../../src/styles/visually-hidden.css";
import type { SiteLocale } from "../../locales";
import { Action } from "../action/Action";
import { otherLanguagePath } from "./language";
import { focusPlace, keepPlace, samePagePlace } from "./place";
import { CLOSED, panelReducer } from "./panel";
import { ProductPanel } from "./ProductPanel";
import { SiteMenu } from "./SiteMenu";
import type { HeaderWords } from "./words";
import "./site-header.css";

/** How long a fine pointer rests on Product before its panel opens, so a pointer crossing opens nothing. */
const INTENT_DELAY = 150;

/** How long the pointer may be away from the bar and the panel before the panel closes. */
const GRACE_DELAY = 300;

/** How far the page must scroll one way before the header follows, so a jittery scroll never flickers it. */
const SCROLL_TURN = 8;

/** Below this relative luminance a ground is dark, and the header takes Ivory words on a dark glass. */
const DARK_GROUND = 0.18;

/** The relative luminance of an `rgb()` or `rgba()` color; `null` for another form or a see-through one. */
function luminance(color: string): number | null {
  const inside = /^rgba?\(([^)]+)\)$/.exec(color)?.[1];
  if (inside === undefined) return null;
  const parts = inside
    .split(/[\s,/]+/)
    .filter((part) => part !== "")
    .map(Number);
  if (parts.length < 3 || parts.some(Number.isNaN) || (parts[3] ?? 1) < 0.5) return null;
  const linear = parts.slice(0, 3).map((value) => {
    const channel = value / 255;
    return channel <= 0.040_45 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!;
}

/**
 * Whether the page's ground under the bar is dark (Moments' night, Eulen's blue, the footer), read from
 * what is drawn there at the page's very edge, where no window or card reaches: the header follows every
 * section without any section having to say what it is.
 */
function darkGround(bar: HTMLElement): boolean {
  const box = bar.getBoundingClientRect();
  const y = Math.max(1, Math.min(window.innerHeight - 1, box.top + box.height / 2));
  for (const element of document.elementsFromPoint(2, y)) {
    if (bar.contains(element)) continue;
    const light = luminance(getComputedStyle(element).backgroundColor);
    if (light !== null) return light < DARK_GROUND;
  }
  return false;
}

/** The device's pointers that hover; a touch's tap is its press, and its leaving means nothing. */
function hovers(event: { pointerType: string }): boolean {
  return event.pointerType === "mouse" || event.pointerType === "pen";
}

/**
 * Whether the header is at the page's top, and whether it is away: as the page scrolls on, it steps out
 * of the way, and it comes back the moment the visitor scrolls back up. With motion reduced it does the
 * same, without travelling (site-header.css).
 */
function useScrollState(
  sentinel: RefObject<HTMLElement | null>,
  header: RefObject<HTMLElement | null>,
) {
  const [state, setState] = useState({ atTop: true, away: false, dark: false });
  useEffect(() => {
    const mark = sentinel.current;
    const bar = header.current;
    if (mark === null || bar === null) return undefined;
    let last = window.scrollY;
    let travel = 0;
    let atTop = true;
    let away = false;
    let dark = false;
    const read = () => {
      const y = window.scrollY;
      const delta = y - last;
      last = y;
      // Each turn of direction starts its count again.
      travel = Math.sign(delta) === Math.sign(travel) ? travel + delta : delta;
      atTop = mark.getBoundingClientRect().top > -SCROLL_TURN;
      if (atTop) away = false;
      else if (travel > SCROLL_TURN) away = true;
      else if (travel < -SCROLL_TURN) away = false;
      dark = darkGround(bar);
    };
    const render = () =>
      setState((previous) =>
        previous.atTop === atTop && previous.away === away && previous.dark === dark
          ? previous
          : { atTop, away, dark },
      );
    const update = () => {
      frame.read(read);
      frame.render(render);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [sentinel, header]);
  return state;
}

export interface SiteHeaderProps {
  locale: SiteLocale;
  words: HeaderWords;
  /** The page's front page in its language: the brand's link. */
  home: string;
  /** The id of the page's `main`, which the skip link moves to. */
  main: string;
}

/**
 * The site's header (docs/design/38-site-structure.md §3, §8; docs/design/44-site-header.md): the brand
 * leading Home, Product with its panel, Pricing and Institutions, then the other language, Sign in and
 * Start free. Narrow, it keeps the brand, Start free and Menu, and Menu opens a sheet holding all of it.
 * It lies over the top of the page on its ground, and once the page has scrolled it steps out of the way
 * and returns, on its own surface, whenever the visitor scrolls back up. Every part of it is in the
 * pre-rendered page and works as links before its scripts run, Product's panel apart.
 */
export function SiteHeader({ locale, words, home, main }: SiteHeaderProps) {
  const root = useRef<HTMLElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const product = useRef<HTMLButtonElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const [panel, dispatch] = useReducer(panelReducer, CLOSED);
  const [menuOpen, setMenuOpen] = useState(false);
  const [focusWithin, setFocusWithin] = useState(false);
  const { atTop, away, dark } = useScrollState(sentinel, root);
  const otherLanguage = otherLanguagePath(useLocation().pathname, locale);
  const panelId = useId();
  const intent = useRef<number | undefined>(undefined);
  const grace = useRef<number | undefined>(undefined);
  const pointerInside = useRef(false);

  useEffect(
    () => () => {
      window.clearTimeout(intent.current);
      window.clearTimeout(grace.current);
    },
    [],
  );

  // Whether the panel is open, for the listeners below, which are set once.
  const isOpen = useRef(false);
  useEffect(() => {
    isOpen.current = panel.open;
  }, [panel.open]);

  // The pointer and the keyboard on the header as a whole: the pointer leaving it (after the grace
  // delay), focus leaving it, and Escape, each close the panel.
  useEffect(() => {
    const node = root.current;
    if (node === null) return undefined;
    const enter = (event: globalThis.PointerEvent) => {
      if (!hovers(event)) return;
      pointerInside.current = true;
      window.clearTimeout(grace.current);
    };
    const leave = (event: globalThis.PointerEvent) => {
      if (!hovers(event)) return;
      pointerInside.current = false;
      window.clearTimeout(intent.current);
      window.clearTimeout(grace.current);
      grace.current = window.setTimeout(() => dispatch({ type: "leave" }), GRACE_DELAY);
    };
    const focusIn = (event: FocusEvent) => {
      setFocusWithin(true);
      // Tab moving on past the panel (to Pricing) leaves it: it closes behind.
      const target = event.target;
      const open = node.querySelector(".site-panel");
      if (
        isOpen.current &&
        target instanceof Node &&
        target !== product.current &&
        open !== null &&
        !open.contains(target)
      ) {
        dispatch({ type: "dismiss" });
      }
    };
    const focusOut = (event: FocusEvent) => {
      const next = event.relatedTarget;
      if (next instanceof Node && node.contains(next)) return;
      setFocusWithin(false);
      // A press on the panel's own ground leaves focus nowhere: the panel is still being used.
      if (next === null && pointerInside.current) return;
      dispatch({ type: "dismiss" });
    };
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !isOpen.current) return;
      event.stopPropagation();
      dispatch({ type: "dismiss" });
      product.current?.focus();
    };
    node.addEventListener("pointerenter", enter);
    node.addEventListener("pointerleave", leave);
    node.addEventListener("focusin", focusIn);
    node.addEventListener("focusout", focusOut);
    node.addEventListener("keydown", key);
    return () => {
      node.removeEventListener("pointerenter", enter);
      node.removeEventListener("pointerleave", leave);
      node.removeEventListener("focusin", focusIn);
      node.removeEventListener("focusout", focusOut);
      node.removeEventListener("keydown", key);
    };
  }, []);

  // A press anywhere outside the header closes the panel.
  useEffect(() => {
    if (!panel.open) return undefined;
    const outside = (event: globalThis.PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) {
        dispatch({ type: "dismiss" });
      }
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [panel.open]);

  const shown = atTop || !away || panel.open || menuOpen || focusWithin;

  const enterProduct = (event: PointerEvent) => {
    if (!hovers(event)) return;
    window.clearTimeout(intent.current);
    intent.current = window.setTimeout(() => dispatch({ type: "hover" }), INTENT_DELAY);
  };
  const leaveProduct = () => window.clearTimeout(intent.current);

  /** A link in the panel: the panel closes, and a place on this page takes the focus once reached. */
  const choose = (event: MouseEvent<HTMLElement>) => {
    const link = event.target instanceof Element ? event.target.closest("a") : null;
    if (link === null) return;
    dispatch({ type: "dismiss" });
    const place = samePagePlace(link, event);
    if (place === null) return;
    event.preventDefault();
    focusPlace(place);
  };

  return (
    <>
      <a className="site-skip" href={`#${main}`}>
        {words.skip}
      </a>
      <div className="site-header-sentinel" ref={sentinel} aria-hidden="true" />
      <header
        className="site-header"
        ref={root}
        data-floating={atTop ? undefined : ""}
        data-tone={dark ? "dark" : undefined}
        data-away={shown ? undefined : ""}
      >
        <div className="site-header-bar">
          <a className="site-header-brand" href={home}>
            <EulenMark className="site-header-mark" />
            <EulenWordmark />
            <span className="eulen-visually-hidden" lang="en" translate="no">
              {words.home}
            </span>
          </a>

          <nav className="site-header-nav" aria-label={words.navLabel}>
            {/* The hero's rings recede behind the actions, as behind its words (contour-field). */}
            <ul className="site-header-list" data-field-quiet="">
              <li className="site-header-item">
                <button
                  ref={product}
                  type="button"
                  {...buttonAttributes({ variant: "ghost", size: "md", reduced: false })}
                  className="eulen-button site-header-product"
                  aria-expanded={panel.open}
                  aria-controls={panelId}
                  onPointerEnter={enterProduct}
                  onPointerLeave={leaveProduct}
                  onClick={() => dispatch({ type: "press" })}
                >
                  {words.product}
                  <ChevronDown
                    className="site-header-chevron"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </button>
                <ProductPanel
                  id={panelId}
                  open={panel.open}
                  words={words.panel}
                  onChoose={choose}
                />
              </li>
              <li className="site-header-item">
                <Action variant="ghost" size="md" href={words.pricing.href}>
                  {words.pricing.label}
                </Action>
              </li>
              <li className="site-header-item">
                <Action variant="ghost" size="md" href={words.institutions.href}>
                  {words.institutions.label}
                </Action>
              </li>
            </ul>
          </nav>

          <div className="site-header-end" data-field-quiet="">
            <Action
              variant="ghost"
              size="md"
              className="site-header-wide"
              href={otherLanguage}
              lang={words.language.lang}
              hrefLang={words.language.lang}
              onClick={keepPlace}
            >
              {words.language.label}
            </Action>
            <Action variant="ghost" size="md" className="site-header-wide" href={words.signIn.href}>
              {words.signIn.label}
            </Action>
            <Action variant="primary" size="md" href={words.startFree.href}>
              {words.startFree.label}
            </Action>
            <button
              ref={menuButton}
              type="button"
              {...buttonAttributes({ variant: "ghost", size: "md", reduced: false })}
              className="eulen-button site-header-menu"
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(true)}
            >
              <Menu className="site-header-menu-icon" strokeWidth={1.75} aria-hidden="true" />
              {words.menu}
            </button>
            <SiteMenu
              locale={locale}
              words={words}
              open={menuOpen}
              onOpenChange={setMenuOpen}
              otherLanguage={otherLanguage}
              returnTo={menuButton}
            />
          </div>
        </div>
      </header>
    </>
  );
}
