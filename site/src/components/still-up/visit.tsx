import {
  createContext,
  type ReactNode,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import type { SiteLocale } from "../../locales";
import { numberLocale, type Phase } from "./words";

/**
 * What the visitor did on this page, which the memory scene reads back to them: only what really happened,
 * held in the page and nowhere else. It is never stored and never sent.
 */
export interface Visit {
  /** The visitor asked to see the page at two in the morning. */
  skipped: boolean;
  pokes: number;
  /** The last question they asked the page about owls. */
  asked: string | null;
  /** The draft's suggestions: how many they took, and how many of their own words they kept. */
  taken: number;
  kept: number;
  /** The last line they wrote themselves. */
  ending: string;
  /** Their score on the quiz, once they finished it. */
  score: number | null;
}

const ARRIVAL: Visit = {
  skipped: false,
  pokes: 0,
  asked: null,
  taken: 0,
  kept: 0,
  ending: "",
  score: null,
};

type Change = Partial<Visit> | ((visit: Visit) => Partial<Visit>);

interface VisitStore {
  read: () => Visit;
  subscribe: (listener: () => void) => () => void;
  note: (change: Change) => void;
}

function createVisit(): VisitStore {
  let visit = ARRIVAL;
  const listeners = new Set<() => void>();
  return {
    read: () => visit,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    note: (change) => {
      visit = { ...visit, ...(typeof change === "function" ? change(visit) : change) };
      for (const listener of listeners) listener();
    },
  };
}

/**
 * The store itself, which never changes, and not the visit: only the scenes that read the visit are drawn
 * again when it does, and never one whose code is still on its way (later.tsx).
 */
const Context = createContext<VisitStore | null>(null);

export function VisitProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createVisit);
  return <Context value={store}>{children}</Context>;
}

export function useVisit(): { visit: Visit; note: VisitStore["note"] } {
  const store = useContext(Context);
  if (store === null) throw new Error("useVisit needs a VisitProvider around it");
  const visit = useSyncExternalStore(store.subscribe, store.read, () => ARRIVAL);
  return { visit, note: store.note };
}

/* ---------- The hour ---------- */

const MINUTE_MS = 60_000;
/** The hour the page skips to when asked: two in the morning. */
const SMALL_HOURS = 2;

function subscribeMinute(listener: () => void): () => void {
  let timer: ReturnType<typeof setTimeout>;
  const wait = () => {
    timer = setTimeout(
      () => {
        listener();
        wait();
      },
      MINUTE_MS - (Date.now() % MINUTE_MS),
    );
  };
  wait();
  return () => clearTimeout(timer);
}

const thisMinute = () => Math.floor(Date.now() / MINUTE_MS);

/** The night's first hour, and the first after it. */
const NIGHT = { from: 21, until: 5 } as const;

export function phaseOf(hour: number): Phase {
  if (hour >= NIGHT.from || hour < NIGHT.until) return "night";
  return hour < 9 ? "dawn" : "day";
}

/**
 * Marks the element it stands in with `data-night` when it is night for the visitor. The pre-rendered page
 * knows no one's hour, so it holds the words for both; this runs as the page is read, before anything is
 * drawn, so no one is met with the day's words at night. The site's policy allows it by its hash, as every
 * inline script (`site/build-tools/server-artifacts.ts`).
 */
export const NIGHT_SCRIPT = `(function () {
  var hour = new Date().getHours();
  if (hour >= ${NIGHT.from} || hour < ${NIGHT.until}) document.currentScript.parentElement.dataset.night = "";
})()`;

/** A time of day as it is said: "2:14 am". */
export function timeText(locale: SiteLocale, time: Date): string {
  return new Intl.DateTimeFormat(locale === "ar" ? numberLocale(locale) : "en-GB", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(time);
}

/**
 * The visitor's own time of day, minute by minute, or two in the morning when they have asked for it. The
 * pre-rendered page knows no one's hour: it reads as day, with no time on it.
 */
export function useHour(): { time: Date | null; phase: Phase } {
  const { visit } = useVisit();
  const minute = useSyncExternalStore(subscribeMinute, thisMinute, () => null);
  return useMemo(() => {
    if (minute === null) return { time: null, phase: "day" as const };
    const time = new Date(minute * MINUTE_MS);
    if (visit.skipped) time.setHours(SMALL_HOURS, 0, 0, 0);
    return { time, phase: phaseOf(time.getHours()) };
  }, [minute, visit.skipped]);
}

/** When the page was opened, for the memory scene; null in the pre-rendered page. */
const openedAt = typeof window === "undefined" ? null : new Date();
export function useArrival(): Date | null {
  return useSyncExternalStore(
    () => () => undefined,
    () => openedAt,
    () => null,
  );
}
