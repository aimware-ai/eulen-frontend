import { animate } from "motion";
import {
  createContext,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  use,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  type CharacterSize,
  type CharacterState,
  EulenCharacter,
} from "../../../src/components/eulen-character";
import { prefersReducedMotion } from "../../../src/lib/motion/reduced-motion";
import "./perch.css";

/**
 * Eulen on its perch (docs/design/56-admin.md §3): one owl to a page, standing on the line the page's
 * work happens on. What the staff member is doing there shows on it: it waits while they write, works
 * while a change is on its way, and says with its face how it went. The words beside it say the same.
 */
export type Mood = "still" | "writing" | "looking" | "sending" | "done" | "refused";

const STATES: Record<Mood, CharacterState> = {
  still: "idle",
  writing: "waiting",
  looking: "thinking",
  sending: "working",
  done: "completed",
  refused: "failed",
};

/** How long Eulen stays pleased before it goes back to its place's own state. */
const PLEASED_MS = 4000;

const MoodContext = createContext<Mood>("still");
const SetMoodContext = createContext<Dispatch<SetStateAction<Mood>>>(() => undefined);

export function MoodProvider({ children }: { children: ReactNode }) {
  const [mood, setMood] = useState<Mood>("still");
  useEffect(() => {
    if (mood !== "done") return undefined;
    const timer = window.setTimeout(() => setMood("still"), PLEASED_MS);
    return () => window.clearTimeout(timer);
  }, [mood]);
  return (
    <SetMoodContext value={setMood}>
      <MoodContext value={mood}>{children}</MoodContext>
    </SetMoodContext>
  );
}

export function useMood(): Mood {
  return use(MoodContext);
}

export function useSetMood(): Dispatch<SetStateAction<Mood>> {
  return use(SetMoodContext);
}

/** Where Eulen last stood, for the moment a page takes to give way to the next. */
let left: { box: DOMRect; at: number } | null = null;
const FLIGHT_WINDOW_MS = 900;
/** `motion.outcome` on the strong ease-out (09-motion.md §3), as Motion takes them. */
const FLIGHT = { duration: 0.45, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] };

export interface PerchedEulenProps {
  /** What it does while nothing is happening here: asleep where nobody can use the place. */
  asleep?: boolean;
  size?: CharacterSize;
  className?: string;
}

/**
 * Eulen, feet on the line under it. When the page it stood on gives way to another with a perch of its
 * own, it flies there: one short arc, from where it was. With reduced motion it is simply there.
 */
export function PerchedEulen({ asleep = false, size = "small", className }: PerchedEulenProps) {
  const mood = useMood();
  const root = useRef<HTMLSpanElement>(null);
  const place = useCallback((node: HTMLSpanElement) => {
    const from = left;
    left = null;
    if (from === null || performance.now() - from.at > FLIGHT_WINDOW_MS || prefersReducedMotion()) {
      return;
    }
    const to = node.getBoundingClientRect();
    if (to.width === 0) return;
    const x = from.box.x + from.box.width / 2 - (to.x + to.width / 2);
    const y = from.box.bottom - to.bottom;
    animate(
      node,
      {
        x: [x, x / 3, 0],
        y: [y, Math.min(y, 0) - to.height / 2, 0],
        scale: [from.box.width / to.width, 1, 1],
      },
      FLIGHT,
    );
  }, []);
  useLayoutEffect(() => {
    const node = root.current;
    if (node === null) return undefined;
    place(node);
    return () => {
      left = { box: node.getBoundingClientRect(), at: performance.now() };
    };
  }, [place]);
  const state = mood === "still" && asleep ? "sleeping" : STATES[mood];
  const ambient = mood === "looking" || mood === "sending" ? "loop" : "brief";
  return (
    <span ref={root} className={["admin-perched", className].filter(Boolean).join(" ")}>
      <EulenCharacter state={state} size={size} ambient={ambient} />
    </span>
  );
}
