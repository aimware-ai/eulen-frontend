import { type ReactNode, useId, useRef } from "react";
import { useReducedMotion } from "../../../../src/lib/motion/reduced-motion";
import type { SiteLocale } from "../../locales";
import { useFitsMark } from "../showcase/fits";
import { useSeenOnce } from "../showcase/seen";
import {
  AssignmentShowcase,
  CoursesShowcase,
  ExamShowcase,
  PassageShowcase,
  UnaskedShowcase,
} from "./showcases";
import "./moments.css";

export interface MomentWords {
  title: string;
  text: string;
  /** What of Eulen the window shows, in a few words. */
  label: string;
}

export interface MomentsWords {
  heading: string;
  lead: string;
  exam: MomentWords;
  passage: MomentWords;
  assignment: MomentWords;
  unasked: MomentWords;
  courses: MomentWords;
}

export type MomentId = "exam" | "passage" | "assignment" | "unasked" | "courses";

const SHOWCASES: Record<MomentId, (props: { locale: SiteLocale }) => ReactNode> = {
  exam: ExamShowcase,
  passage: PassageShowcase,
  assignment: AssignmentShowcase,
  unasked: UnaskedShowcase,
  courses: CoursesShowcase,
};

/**
 * The night's order. The question you'd rather not ask comes last: its Eulen, awake in the new chat, is
 * where the bridge into "How Eulen answers" starts (bridge/EulenBridge.tsx).
 */
export const MOMENT_ORDER: readonly MomentId[] = [
  "exam",
  "passage",
  "assignment",
  "courses",
  "unasked",
];

export interface MomentsProps {
  locale: SiteLocale;
  words: MomentsWords;
}

/**
 * Moments (docs/design/40-site-moments.md): the night a student studies in, and Eulen through it. Its
 * words open it; five moments follow, the words and a lit window onto Eulen alternating sides. Each window plays one small live detail the
 * first time it is seen; with motion reduced everything is shown as it ends.
 */
export function Moments({ locale, words }: MomentsProps) {
  const heading = useId();
  const root = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();

  useSeenOnce(root, ".moment", reduced);
  useFitsMark(root, ".moment-thread");

  return (
    <section className="moments" ref={root} aria-labelledby={heading}>
      <header className="moments-head">
        <h2 id={heading} className="moments-heading">
          {words.heading}
        </h2>
        <p className="moments-lead">{words.lead}</p>
      </header>
      <ul className="moments-list">
        {MOMENT_ORDER.map((id, index) => {
          const Showcase = SHOWCASES[id];
          const moment = words[id];
          return (
            <li key={id} id={id} className="moment" data-side={index % 2 === 0 ? "start" : "end"}>
              <div className="moment-words">
                <h3 className="moment-title">{moment.title}</h3>
                <p className="moment-text">{moment.text}</p>
                <p className="moment-label">{moment.label}</p>
              </div>
              <div className="moment-window" data-moment={id}>
                <Showcase locale={locale} />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
