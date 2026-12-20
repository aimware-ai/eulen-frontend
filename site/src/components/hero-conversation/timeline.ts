import type { Scenario, StatusPhase } from "./scenario";

/**
 * The hero's conversation as a pure function of time (docs/design/39-site-hero-and-footer.md §2.1):
 * `frameAt(plan, t)` says exactly what is on screen `t` milliseconds in. Pausing stops the clock,
 * reduced motion shows `frameAt(plan, plan.end)`, and a replay starts the clock again; nothing else
 * holds state.
 *
 * Every stage runs faster than the real model would, calibrated so it still reads as what it is: typing
 * that can be followed, a status long enough to read once, an answer that streams quickly but word by
 * word, a run's steps arriving one after another.
 */
export const TIMING = {
  /** Before the first keystroke, once the hero has settled. */
  lead: 600,
  /** A file chip appearing and uploading in the composer. */
  attach: 700,
  /** After the upload, before typing. */
  afterAttach: 250,
  /** Typing: one character every so long, and a pause after punctuation. */
  perChar: 40,
  punctuation: 120,
  /** A typed question waits this long before it goes. */
  beforeSend: 350,
  /** The cursor: appearing, travelling to a control, pressing it, and resting between moves. */
  cursorIn: 200,
  cursorMove: 600,
  cursorShortMove: 450,
  press: 150,
  between: 220,
  /** The Deep research confirmation opening and closing. */
  dialogIn: 320,
  dialogOut: 200,
  /** Each status the line shows before an answer: long enough to read once. */
  status: 1250,
  /** Answers revealed word by word, in characters a second. */
  chatRate: 165,
  researchRate: 320,
  councilRate: 230,
  /** A run: from queued to planning, the plan, each step, and the writing. */
  runQueued: 450,
  planning: 1400,
  step: 520,
  sourceStep: 360,
  writing: 1400,
  /** A Council session: convening, each view, each review, the writing. */
  convening: 1000,
  take: 900,
  review: 600,
  councilWriting: 1100,
  /** Sources settling in under a finished answer. */
  sources: 280,
} as const;

/** What the cursor is doing: heading to a control, pressing it, or gone. */
export interface CursorFrame {
  target: "toggle" | "send" | "start";
  pressing: boolean;
}

export interface Frame {
  /** The files in the composer, and how far their upload has come (0–1); null with none. */
  upload: number | null;
  /** What the composer holds. */
  draft: string;
  /** Deep research or Council is chosen. */
  toggled: boolean;
  cursor: CursorFrame | null;
  /** The Deep research confirmation is shown. */
  confirming: boolean;
  /** The question has been sent and stands in the thread. */
  sent: boolean;
  /** What the status line says, before the answer's first word. */
  status: StatusPhase | null;
  /** How many of a run's or session's steps have arrived. */
  steps: number;
  run: "queued" | "running" | "completed" | null;
  /** How much of the answer (or report) is shown, in characters. */
  shown: number;
  /** The answer is complete and its sources are shown. */
  done: boolean;
}

interface Mark {
  at: number;
}

/** The schedule a scenario plays to, worked out once. */
export interface Plan {
  scenario: Scenario;
  /** When each character of the question is typed. */
  keys: number[];
  attachAt: number | null;
  typedAt: number;
  toggleAt: (Mark & { arrive: number }) | null;
  sendAt: (Mark & { arrive: number }) | null;
  confirm: { open: number; arrive: number; press: number; close: number } | null;
  sentAt: number;
  /** When each status of an ordinary turn begins. */
  statuses: { phase: StatusPhase; at: number }[];
  /** When each of a run's or session's steps arrives. */
  stepTimes: number[];
  runningAt: number | null;
  answerAt: number;
  /** Where the answer may stop growing: after each word. */
  breaks: number[];
  rate: number;
  answeredAt: number;
  end: number;
}

const PUNCTUATION = /[.,;:?!،؛؟]/;

/** Word ends in `text`: where a word-by-word reveal may stop. The last is the whole text. */
function wordBreaks(text: string): number[] {
  const breaks: number[] = [];
  for (let i = 1; i < text.length; i++) {
    if (/\s/.test(text[i]!) && !/\s/.test(text[i - 1]!)) breaks.push(i);
  }
  breaks.push(text.length);
  return breaks;
}

/** A small, repeatable unevenness for character `i`, so typing never ticks like a metronome. */
function jitter(i: number): number {
  const x = Math.sin(i * 12.9898) * 43758.5453;
  return (x - Math.floor(x) - 0.5) * 24;
}

function stepDelay(step: unknown, mode: "research" | "council"): number {
  const kind = typeof step === "object" && step !== null && "kind" in step ? String(step.kind) : "";
  if (mode === "council") {
    if (kind === "convened") return TIMING.convening;
    if (kind === "take") return TIMING.take;
    if (kind === "review") return TIMING.review;
    return TIMING.review;
  }
  if (kind === "plan") return TIMING.planning;
  if (kind === "source") return TIMING.sourceStep;
  return TIMING.step;
}

/** Works out when everything in `scenario` happens. */
export function planOf(scenario: Scenario): Plan {
  let t: number = TIMING.lead;
  let attachAt: number | null = null;
  if (scenario.files !== undefined && scenario.files.length > 0) {
    attachAt = t;
    t += TIMING.attach + TIMING.afterAttach;
  }
  const keys: number[] = [];
  for (let i = 0; i < scenario.question.length; i++) {
    t += TIMING.perChar + jitter(i);
    keys.push(t);
    if (PUNCTUATION.test(scenario.question[i]!)) t += TIMING.punctuation;
  }
  const typedAt = t;
  t += TIMING.beforeSend;

  let toggleAt: Plan["toggleAt"] = null;
  let sendAt: Plan["sendAt"] = null;
  let confirm: Plan["confirm"] = null;
  if (scenario.mode !== "chat") {
    const arriveToggle = t + TIMING.cursorIn + TIMING.cursorMove;
    toggleAt = { arrive: arriveToggle, at: arriveToggle + TIMING.press };
    const arriveSend = toggleAt.at + TIMING.between + TIMING.cursorShortMove;
    sendAt = { arrive: arriveSend, at: arriveSend + TIMING.press };
    t = sendAt.at;
    if (scenario.mode === "research") {
      const open = t;
      const arrive = open + TIMING.dialogIn + TIMING.cursorShortMove;
      const press = arrive + TIMING.press;
      confirm = { open, arrive, press, close: press + TIMING.dialogOut };
      t = confirm.close;
    }
  }
  const sentAt = t;

  const statuses: Plan["statuses"] = [];
  const stepTimes: number[] = [];
  let runningAt: number | null = null;
  let rate: number = TIMING.chatRate;
  if (scenario.mode === "chat") {
    for (const phase of scenario.status) {
      statuses.push({ phase, at: t });
      t += TIMING.status;
    }
    if (scenario.status.length === 0) t += TIMING.status * 0.6;
  } else {
    runningAt = t + TIMING.runQueued;
    t = runningAt;
    for (const step of scenario.steps) {
      t += stepDelay(step, scenario.mode);
      stepTimes.push(t);
    }
    t += scenario.mode === "research" ? TIMING.writing : TIMING.councilWriting;
    rate = scenario.mode === "research" ? TIMING.researchRate : TIMING.councilRate;
  }
  const answerAt = t;
  const answeredAt = answerAt + (scenario.answer.length / rate) * 1000;
  const end = answeredAt + TIMING.sources;
  return {
    scenario,
    keys,
    attachAt,
    typedAt,
    toggleAt,
    sendAt,
    confirm,
    sentAt,
    statuses,
    stepTimes,
    runningAt,
    answerAt,
    breaks: wordBreaks(scenario.answer),
    rate,
    answeredAt,
    end,
  };
}

/** How many of `times` have come by `t`. */
function countBy(times: readonly number[], t: number): number {
  let low = 0;
  let high = times.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (times[middle]! <= t) low = middle + 1;
    else high = middle;
  }
  return low;
}

function cursorAt(plan: Plan, t: number): CursorFrame | null {
  const { toggleAt, sendAt, confirm } = plan;
  if (toggleAt === null || sendAt === null) return null;
  const appears = toggleAt.arrive - TIMING.cursorMove - TIMING.cursorIn;
  if (t < appears) return null;
  if (t < toggleAt.at) return { target: "toggle", pressing: t >= toggleAt.arrive };
  if (t < sendAt.at) return { target: "send", pressing: t >= sendAt.arrive };
  if (confirm !== null && t < confirm.close) {
    if (t < confirm.open + TIMING.dialogIn) return { target: "send", pressing: false };
    return { target: "start", pressing: t >= confirm.arrive && t < confirm.press };
  }
  return null;
}

/** What is on screen `t` milliseconds into `plan`. */
export function frameAt(plan: Plan, t: number): Frame {
  const { scenario } = plan;
  const sent = t >= plan.sentAt;
  const typed = sent ? 0 : countBy(plan.keys, t);
  const upload =
    plan.attachAt === null || sent || t < plan.attachAt
      ? null
      : Math.min(1, (t - plan.attachAt) / TIMING.attach);
  const toggled = plan.toggleAt !== null && t >= plan.toggleAt.at && !sent;

  let status: StatusPhase | null = null;
  if (sent && t < plan.answerAt && plan.statuses.length > 0) {
    const index = countBy(
      plan.statuses.map((s) => s.at),
      t,
    );
    status = plan.statuses[Math.max(0, index - 1)]!.phase;
  }

  const steps = countBy(plan.stepTimes, t);
  let run: Frame["run"] = null;
  if (scenario.mode !== "chat" && sent) {
    if (plan.runningAt !== null && t < plan.runningAt) run = "queued";
    else run = t >= plan.answerAt ? "completed" : "running";
  }

  let shown = 0;
  if (t >= plan.answerAt) {
    const reach = ((t - plan.answerAt) / 1000) * plan.rate;
    const index = countBy(plan.breaks, reach);
    shown = index === 0 ? 0 : plan.breaks[index - 1]!;
    if (t >= plan.answeredAt) shown = scenario.answer.length;
  }

  return {
    upload,
    draft: scenario.question.slice(0, typed),
    toggled,
    cursor: cursorAt(plan, t),
    confirming: plan.confirm !== null && t >= plan.confirm.open && t < plan.confirm.close,
    sent,
    status,
    steps,
    run,
    shown,
    done: t >= plan.end,
  };
}
