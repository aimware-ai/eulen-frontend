import { isFinished, type LiveTurn, type Message, type TurnRequest } from "../conversation";
import type { CouncilSession } from "../council/api";
import type { ResearchRun } from "../research/api";
import type { FollowedRun } from "../run-trail/follow-store";

/**
 * What the conversation shows, in order (19-workspace-architecture.md §8): the thread's stored messages
 * up to where a live turn starts, the live turns after them, the messages waiting in the queue, and the
 * Deep research runs and Council sessions. Nothing is shown twice: a live turn steps aside once the stored messages hold its
 * answer, and a stored message that a live turn is still writing is shown from the live turn.
 */
export type ChatItem =
  | { kind: "message"; key: string; message: Message; notice: LiveTurn | null }
  | { kind: "live-user"; key: string; turn: LiveTurn }
  | { kind: "live-answer"; key: string; turn: LiveTurn }
  | { kind: "queued"; key: string; request: TurnRequest }
  | { kind: "run"; key: string; run: ResearchRun }
  | { kind: "council"; key: string; session: CouncilSession };

export interface ConversationSources {
  /** The thread's stored path, oldest first. */
  messages: readonly Message[];
  /** The thread's turns this tab follows or kept for their notice, oldest first. */
  turns: readonly LiveTurn[];
  /** The thread's running submission, as its snapshot says. */
  running: TurnRequest | null;
  /** The submissions waiting, in the order they will run. */
  queue: readonly TurnRequest[];
  /** Runs waiting or working, and those that ended while the thread was shown. */
  runs: readonly ResearchRun[];
  /** Council sessions waiting or working, and those that ended while the thread was shown. */
  sessions?: readonly CouncilSession[];
  /** For a live edit, by its key: the message it changed, whose version and what followed are replaced. */
  edits: ReadonlyMap<string, string>;
  /**
   * Deep research reports and Council answers still being revealed in their job's place (20-chat.md
   * §20, §21): the job's item shows them until the reveal ends, then the stored message takes over.
   */
  revealing?: ReadonlySet<string>;
}

/** Whether the live turn shows the student's words of its own (a regeneration answers stored words). */
function hasOwnWords(turn: LiveTurn): boolean {
  return turn.kind !== "regenerate";
}

/** The roles a student reads: their messages and Eulen's answers. */
const SHOWN_ROLES: ReadonlySet<string> = new Set(["user", "assistant"]);

export function conversationItems({
  messages: path,
  turns,
  running,
  queue,
  runs,
  sessions = [],
  edits,
  revealing = new Set(),
}: ConversationSources): ChatItem[] {
  const messages = path.filter((message) => SHOWN_ROLES.has(message.role));
  const queued = new Set(queue.map((request) => request.id));
  const byId = new Map(messages.map((message) => [message.id, message]));
  /**
   * Whether the thread, as read, holds a turn's answer: its message, with its words. A thread read
   * while the answer was written holds the same message empty, and the answer is the live turn's
   * until the thread is read again.
   */
  const holds = (turn: LiveTurn) =>
    turn.messageId !== null && (byId.get(turn.messageId)?.content ?? "") !== "";
  // The queue can list a send of this tab before the send's own stream has named it (the backend
  // publishes the snapshot inside the submission): an unnamed send whose words a waiting entry holds is
  // that entry, which shows it.
  const waitingWords = new Set(queue.map((request) => request.content));
  /**
   * A turn followed from the thread (keyed by its request) that the thread, read again, neither runs nor
   * holds waiting has ended there, and its stream has not said so yet. Where the thread already holds
   * its exchange, the question with its answer written, that exchange is shown once, as stored; the
   * turn's end then hands it over as any finished turn's does. Read in the moment between the answer
   * being stored and the turn being closed, the thread still lists it running: the stored question is
   * then that turn's own when it is no older than its request, not an earlier one in the same words. A send of this tab has its own key, so a
   * new question in the words of the last one is never taken for it.
   */
  const lastQuestion = messages.findLast((message) => message.role === "user");
  const answered =
    lastQuestion !== undefined &&
    messages.some(
      (message) =>
        message.role === "assistant" &&
        message.parent_message_id === lastQuestion.id &&
        message.content !== "",
    );
  const endedHere = (turn: LiveTurn) =>
    turn.requestId !== null &&
    turn.key === turn.requestId &&
    answered &&
    lastQuestion.content === turn.content &&
    (running?.id !== turn.requestId ||
      Date.parse(lastQuestion.created_at) >= Date.parse(running.created_at));
  const unfinished = turns.filter(
    (turn) =>
      !isFinished(turn.phase) &&
      !endedHere(turn) &&
      (turn.requestId === null
        ? !(turn.kind === "send" && waitingWords.has(turn.content))
        : !queued.has(turn.requestId)),
  );

  // Hidden from the stored path: what a live turn is still writing, and what an edit replaces.
  const hidden = new Set<string>(revealing);
  const last = messages.at(-1);
  if (running !== null && last !== undefined && last.role === "assistant" && last.content === "") {
    hidden.add(last.id);
    const parent = messages.find((message) => message.id === last.parent_message_id);
    const live = unfinished.find((turn) => turn.requestId === running.id);
    if (parent !== undefined && live !== undefined && hasOwnWords(live)) hidden.add(parent.id);
  } else if (running !== null && last !== undefined && last.role === "user") {
    // A thread read before the running turn's answer has a message holds only its question: the live
    // turn shows it with the answer it is writing, once (another member's turn, followed in a shared
    // thread, reads this way).
    const live = unfinished.find((turn) => turn.requestId === running.id);
    if (live !== undefined && hasOwnWords(live) && live.content === last.content) {
      hidden.add(last.id);
    }
  } else if (last !== undefined) {
    // The activity stream says a turn has ended before its own stream does, while the messages are still
    // those read as it was answered: its question, with an empty answer or none. The live turn goes on
    // showing them until the thread is read again. With no answer to tell it by, only a turn followed
    // from the thread is known to be that question's; a send of this tab may be asking it again.
    const empty = last.role === "assistant" && last.content === "" ? last : undefined;
    const question = empty
      ? messages.find((message) => message.id === empty.parent_message_id)
      : last.role === "user"
        ? last
        : undefined;
    const live = unfinished.find(
      (turn) =>
        turn.requestId !== null &&
        (hasOwnWords(turn)
          ? turn.content === question?.content &&
            (empty !== undefined || turn.key === turn.requestId)
          : empty !== undefined),
    );
    if (live !== undefined) {
      if (empty !== undefined) hidden.add(empty.id);
      if (question !== undefined && hasOwnWords(live)) hidden.add(question.id);
    }
  }
  // An edit replaces its message and what followed it until the thread holds the edit's answer: while
  // it is written, and in the moment between its end and the thread being read again.
  for (const turn of turns) {
    if (holds(turn)) continue;
    const edited = edits.get(turn.key);
    const from = edited === undefined ? -1 : messages.findIndex((message) => message.id === edited);
    if (from >= 0) for (const message of messages.slice(from)) hidden.add(message.id);
  }

  // A finished turn's notice belongs to its stored answer, once the thread holds it.
  const notices = new Map<string, LiveTurn>();
  const finishedApart: LiveTurn[] = [];
  for (const turn of turns) {
    if (!isFinished(turn.phase)) continue;
    if (turn.messageId !== null && holds(turn)) {
      notices.set(turn.messageId, turn);
      continue;
    }
    finishedApart.push(turn);
    // Its empty copy in the thread as read gives way to the live answer.
    if (turn.messageId !== null) hidden.add(turn.messageId);
  }

  const items: ChatItem[] = [];
  for (const message of messages) {
    if (hidden.has(message.id)) continue;
    items.push({
      kind: "message",
      key: message.id,
      message,
      notice: notices.get(message.id) ?? null,
    });
  }

  // Finished turns the thread does not hold (yet): their words while it is read again, or a turn that
  // ended without an answer stored (it failed, or was withdrawn by someone else) with its notice.
  for (const turn of [...finishedApart, ...unfinished].toSorted(
    (a, b) => turns.indexOf(a) - turns.indexOf(b),
  )) {
    const lastUser = messages.findLast(
      (message) => message.role === "user" && !hidden.has(message.id),
    );
    const wordsStored = isFinished(turn.phase) && lastUser?.content === turn.content;
    if (hasOwnWords(turn) && !wordsStored) {
      items.push({ kind: "live-user", key: `${turn.key}:user`, turn });
    }
    if (turn.phase !== "waiting") {
      items.push({ kind: "live-answer", key: `${turn.key}:answer`, turn });
    }
  }

  for (const request of queue) items.push({ kind: "queued", key: request.id, request });

  // Deep research runs and Council sessions in the order they were asked for, whatever their kind.
  const seen = new Set<string>();
  const jobs: { at: number; item: ChatItem }[] = [];
  for (const run of runs) {
    if (seen.has(run.id)) continue;
    seen.add(run.id);
    jobs.push({
      at: startedAt(run.created_at ?? run.started_at),
      item: { kind: "run", key: `run:${run.id}`, run },
    });
  }
  for (const session of sessions) {
    if (seen.has(session.id)) continue;
    seen.add(session.id);
    jobs.push({
      at: startedAt(session.created_at),
      item: { kind: "council", key: `council:${session.id}`, session },
    });
  }
  // A stable sort: jobs with no time (a research run still queued, before the backend gives one)
  // keep their place after those with one, in the order the thread lists them.
  for (const job of jobs.toSorted((a, b) => (a.at === b.at ? 0 : a.at - b.at)))
    items.push(job.item);
  return items;
}

/** A job's time for ordering, or the end of the line where it has none. */
function startedAt(time: string | null | undefined): number {
  const at = time === null || time === undefined ? Number.NaN : Date.parse(time);
  return Number.isNaN(at) ? Number.POSITIVE_INFINITY : at;
}

/**
 * The finished turns kept beside a student's message that belong to its exchange: one that wrote an
 * answer to it, or one that ended without a stored answer whose words are the message's (a failure, a
 * withdrawal by someone else). Deleting the exchange dismisses them; otherwise, once the thread no
 * longer lists the message, `conversationItems` would draw them on their own again (20-chat.md D35).
 */
export function turnsOfExchange(
  messages: readonly Message[],
  turns: readonly LiveTurn[],
  messageId: string,
): LiveTurn[] {
  const message = messages.find((each) => each.id === messageId);
  if (message === undefined) return [];
  const answers = new Set(
    messages
      .filter((each) => each.role === "assistant" && each.parent_message_id === messageId)
      .map((each) => each.id),
  );
  return turns.filter(
    (turn) =>
      isFinished(turn.phase) &&
      (turn.messageId !== null
        ? answers.has(turn.messageId)
        : message.role === "user" && turn.content === message.content),
  );
}

/** What `shownRuns` and `handOver` read of a Deep research run or a Council session. */
interface Job {
  id: string;
  status: string;
  message_id: string | null;
}

function isActive(status: string): boolean {
  return status === "queued" || status === "running";
}

/**
 * The jobs to show (Deep research runs, Council sessions): those the thread lists, then those that
 * ended here and it no longer lists.
 */
export function shownRuns<J extends Job>(active: readonly J[], ended: readonly J[]): J[] {
  const listed = new Set(active.map((run) => run.id));
  return [
    ...active.filter((run) => isActive(run.status)),
    ...ended.filter((run) => !listed.has(run.id)),
  ];
}

/**
 * Which jobs still show in their own place, and which stored answers wait behind them (20-chat.md
 * §20, §21; the same for a Council session's answer as for a research report): a finished run's report is revealed in the run's place, then the stored message takes over
 * once the thread holds it and the reveal has ended. The stored message is the report: where the words
 * that arrived on the stream are not all of it, it takes over at once, so a partial report is never
 * left standing as the whole.
 */
export function handOver<J extends Job>(
  runs: readonly J[],
  messages: readonly Message[],
  followed: Readonly<
    Record<
      string,
      Pick<FollowedRun<{ id: string; seq: number }>, "outcome" | "report" | "revealed">
    >
  >,
): { runs: J[]; revealing: Set<string> } {
  const shown: J[] = [];
  const revealing = new Set<string>();
  for (const run of runs) {
    const follow = followed[run.id];
    const outcome = follow?.outcome ?? null;
    // The answer the stream named; else the one the thread names for the job (a `done` that named
    // none, its answer delivered later), by the job's id on the message.
    const reportId =
      (outcome?.kind === "done" ? outcome.messageId : null) ??
      run.message_id ??
      messages.find(
        (message) => message.research_run_id === run.id || message.council_session_id === run.id,
      )?.id ??
      null;
    const stored =
      reportId === null ? undefined : messages.find((message) => message.id === reportId);
    const held = stored !== undefined && stored.content !== "";
    const finished = outcome?.kind === "done" || run.status === "completed";
    const report = follow?.report ?? "";
    const stillRevealing =
      report !== "" && !(follow?.revealed ?? true) && (!held || stored.content === report);
    if (finished && held && !stillRevealing) continue;
    shown.push(run);
    if (report !== "" && reportId !== null) revealing.add(reportId);
  }
  return { runs: shown, revealing };
}

/**
 * The thread's Deep research runs and Council sessions as the conversation shows them: each still in
 * its own place, or handed over to its stored answer (`handOver`), and the answers of both kinds still
 * being revealed in their job's place, in one set for the conversation's items.
 */
export function jobsShown({
  messages,
  runs,
  sessions,
  followedRuns,
  followedSessions,
}: {
  messages: readonly Message[];
  runs: readonly ResearchRun[];
  sessions: readonly CouncilSession[];
  followedRuns: Parameters<typeof handOver>[2];
  followedSessions: Parameters<typeof handOver>[2];
}): { runs: ResearchRun[]; sessions: CouncilSession[]; revealing: Set<string> } {
  const research = handOver(runs, messages, followedRuns);
  const council = handOver(sessions, messages, followedSessions);
  return {
    runs: research.runs,
    sessions: council.runs,
    revealing: new Set([...research.revealing, ...council.revealing]),
  };
}
