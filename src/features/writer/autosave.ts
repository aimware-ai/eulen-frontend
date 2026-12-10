import { ApiError, backgroundDelay, BACKGROUND_ROUNDS } from "../../lib/api";
import { logger } from "../../lib/log/log";
import type { WriterDocument } from "./api";
import type { ContentProblem, Kind } from "./kinds";

/**
 * Saving a document as the student writes (31-writer-architecture.md §7): no Save button to forget,
 * and a status that is always true. A change is saved after a short pause in typing, and at least
 * every few seconds while typing goes on; until the backend has it, it is kept in the tab (`unsaved.ts`).
 * Every save names the version it was edited from (`If-Match`), so a change made elsewhere meanwhile is
 * met as a conflict the student settles, never overwritten. Pure state and timers, no React: the screen
 * starts it when it mounts and stops it when it unmounts (`start`, `dispose`, which StrictMode may run
 * more than once), subscribes to it (`useSyncExternalStore`), and what is waiting or under way when the
 * screen is left is still sent.
 */

const log = logger("writer", "autosave");

/** What the status line says, and what the screen offers. */
export type SaveState =
  /** Everything the student wrote is saved; `at` is when the last save finished (null: none this visit). */
  | { kind: "saved"; at: number | null }
  /** A change is waiting for the pause in typing. */
  | { kind: "pending" }
  | { kind: "saving" }
  /**
   * The backend could not be reached. The change is kept in the tab and sent again on its own: when the
   * device is back online, and after a growing wait otherwise.
   */
  | { kind: "offline" }
  /**
   * The backend refused the change and repeating it as it is cannot help (it is too large, a part of it
   * is not valid, the document is gone or no longer editable on this plan). `problem` is set when the
   * client found the reason itself, before sending.
   */
  | { kind: "refused"; error: ApiError | null; problem: ContentProblem | null }
  /** The document changed elsewhere since this tab's version. `server` is what it holds now. */
  | { kind: "conflict"; server: WriterDocument };

export interface AutosaveDeps<C> {
  /** What this kind's content is: how it is read, what the backend would refuse, equality by value. */
  kind: Pick<Kind<C, unknown>, "parse" | "problem" | "same">;
  /** Saves `content` against `version`; resolves with the document as stored. */
  save: (content: C, version: number) => Promise<WriterDocument>;
  /** The document as the backend holds it now. */
  fetch: () => Promise<WriterDocument>;
  /** The content of a document as this editor reads it, or null where it cannot. */
  contentOf: (document: WriterDocument) => C | null;
  /** Where unsaved writing is kept until it is saved (`sessionStorage`), and under which key. */
  storage: Storage | null;
  storageKey: string;
  /** Whether the device reports a connection. */
  online: () => boolean;
  /** Subscribes to the device coming back online. */
  onOnline: (listener: () => void) => () => void;
  /**
   * The backend stored a version of the document: the screen keeps its cache of the document in step,
   * so a document reopened later in this visit opens as it is now, never as it was when first read.
   */
  onStored?: (document: WriterDocument) => void;
}

/** How long typing must pause before a save, and the longest a change waits while typing goes on. */
export const PAUSE_MS = 1_500;
export const MAX_WAIT_MS = 10_000;

interface Kept<C> {
  version: number;
  content: C;
}

/** Unsaved writing a previous visit in this tab left, if any. */
export function readKept<C>(
  storage: Storage | null,
  key: string,
  parse: (raw: unknown) => C | null,
): Kept<C> | null {
  if (storage === null) return null;
  try {
    const raw = storage.getItem(key);
    if (raw === null) return null;
    const value: unknown = JSON.parse(raw);
    if (typeof value === "object" && value !== null && "version" in value && "content" in value) {
      const content = parse(value.content);
      if (typeof value.version === "number" && content !== null) {
        return { version: value.version, content };
      }
    }
  } catch {
    // Unreadable: nothing to restore, and it is replaced by the next change.
  }
  return null;
}

export class Autosave<C> {
  private state: SaveState = { kind: "saved", at: null };
  private readonly listeners = new Set<() => void>();
  /** The version of the document the editor's content was edited from. */
  private version: number;
  /** What the backend holds at `version`, in its own canonical form, as far as this tab knows. */
  private stored: C;
  /** The editor's latest content, while it is not known to be stored. */
  private unsaved: C | null = null;
  /**
   * Content sent whose answer never came (a dropped connection): the backend may hold it. A conflict
   * that finds one of these stored is this tab's own save, not a change made elsewhere.
   */
  private unacknowledged: C[] = [];
  private pauseTimer: ReturnType<typeof setTimeout> | null = null;
  private maxTimer: ReturnType<typeof setTimeout> | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private failedRounds = 0;
  private inFlight: Promise<void> | null = null;
  /** Bumped by `reset`: a save answered after it belongs to content the editor no longer shows. */
  private epoch = 0;
  /** Bumped by `start` and `dispose`: a stop finishing late never stops a newer start. */
  private session = 0;
  private stopOnline: (() => void) | null = null;
  /** Stopped: changes are no longer accepted, though what is waiting is still sent. */
  private stopped = true;

  constructor(
    private readonly deps: AutosaveDeps<C>,
    initial: { version: number; content: C },
  ) {
    this.version = initial.version;
    this.stored = initial.content;
  }

  getState = (): SaveState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** The version the editor's content stands on: what an action that needs it (a suggestion) is made against. */
  currentVersion(): number {
    return this.version;
  }

  /** The content the backend holds at `currentVersion()`, exactly as it stores it. */
  storedContent(): C {
    return this.stored;
  }

  /** Whether everything is saved. */
  isClean(): boolean {
    return this.unsaved === null && this.inFlight === null;
  }

  private set(state: SaveState) {
    this.state = state;
    for (const listener of this.listeners) listener();
  }

  /** The screen is showing the document: changes are accepted and the device's return is listened for. */
  start() {
    this.session += 1;
    this.stopped = false;
    this.stopOnline ??= this.deps.onOnline(() => {
      if (this.state.kind === "offline") this.retryNow();
    });
  }

  /** The editor changed: keep the change, and save it after the pause. */
  edit(content: C) {
    if (this.stopped) return;
    // Not compared with what is saved: on a long document that costs every keystroke, and a change
    // typed and undone costs one save that the backend records as no change at all.
    this.unsaved = content;
    if (this.state.kind === "conflict") {
      this.keep(content);
      return;
    }
    // Offline, a retry is already on its way; once those have run out, a new change tries again.
    if (this.state.kind === "offline" && this.retryTimer !== null) return;
    if (this.inFlight === null) this.set({ kind: "pending" });
    if (this.pauseTimer !== null) clearTimeout(this.pauseTimer);
    this.pauseTimer = setTimeout(() => void this.flush(), PAUSE_MS);
    this.maxTimer ??= setTimeout(() => void this.flush(), MAX_WAIT_MS);
  }

  /**
   * Saves now whatever is unsaved, and resolves once everything is saved (true) or the save could not
   * be made (false: offline, refused, in conflict). For actions that need the backend to hold exactly
   * what the student sees: asking Eulen, exporting, restoring a version.
   */
  async flush(): Promise<boolean> {
    this.clearTimers();
    for (;;) {
      if (this.inFlight !== null) {
        await this.inFlight;
        continue;
      }
      if (this.unsaved === null) return this.state.kind === "saved";
      if (this.state.kind === "conflict") return false;
      const sent = this.unsaved;
      // Kept in the tab before it is sent, so a failure or a reload meanwhile loses none of it.
      this.keep(sent);
      const problem = this.deps.kind.problem(sent);
      if (problem !== null) {
        this.set({ kind: "refused", error: null, problem });
        return false;
      }
      this.inFlight = this.send(sent);
      await this.inFlight;
      this.inFlight = null;
      if (this.state.kind !== "saving") return false;
      if (this.unsaved === null) {
        this.set({ kind: "saved", at: Date.now() });
        return true;
      }
      // Written to while saving: the newer change goes next.
    }
  }

  private async send(sent: C): Promise<void> {
    this.set({ kind: "saving" });
    const epoch = this.epoch;
    this.unacknowledged.push(sent);
    try {
      const document = await this.deps.save(sent, this.version);
      if (epoch === this.epoch) this.adopt(document, sent);
    } catch (error) {
      if (epoch === this.epoch) await this.failed(error);
    }
  }

  /** The backend holds `sent` at the document's new version. */
  private adopt(document: WriterDocument, sent: C) {
    this.version = document.version;
    this.stored = this.deps.contentOf(document) ?? sent;
    this.unacknowledged = [];
    this.failedRounds = 0;
    this.deps.onStored?.(document);
    // The same object: nothing was typed while it was on its way.
    if (this.unsaved === sent) {
      this.unsaved = null;
      this.forgetKept();
    }
  }

  private async failed(error: unknown): Promise<void> {
    if (error instanceof ApiError && error.status === 409 && error.code === "version_conflict") {
      // Someone saved first, or one of this tab's own saves arrived while its answer was lost. Read
      // what the backend holds: if it is something this tab sent, that save did happen, and whatever
      // was typed since goes next.
      let server: WriterDocument;
      try {
        server = await this.deps.fetch();
      } catch (readError) {
        this.offlineOrRefused(readError);
        return;
      }
      const content = this.deps.contentOf(server);
      const own =
        content === null
          ? undefined
          : this.unacknowledged.find((each) => this.deps.kind.same(each, content));
      if (own !== undefined) {
        this.adopt(server, own);
        return;
      }
      log.info("A save met a newer version of its document", { version: this.version });
      this.set({ kind: "conflict", server });
      return;
    }
    this.offlineOrRefused(error);
  }

  private offlineOrRefused(error: unknown) {
    const transient =
      error instanceof ApiError
        ? error.kind === "network" || error.kind === "timeout" || error.retryable
        : false;
    if (!transient) {
      this.set({
        kind: "refused",
        error: error instanceof ApiError ? error : null,
        problem: null,
      });
      return;
    }
    this.set({ kind: "offline" });
    // Tried again on its own: at once when the device is back online, else after a growing wait; past
    // the background rounds it waits for the device or the student's next change.
    if (!this.stopped && (this.failedRounds < BACKGROUND_ROUNDS || this.deps.online())) {
      const delay = backgroundDelay(this.failedRounds);
      this.failedRounds += 1;
      this.retryTimer = setTimeout(() => this.retryNow(), delay);
    }
  }

  /** Tries the unsaved change again now (the device came back, or the student asked). */
  retryNow() {
    if (this.retryTimer !== null) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    if (this.state.kind === "offline" || this.state.kind === "refused") {
      this.set({ kind: "pending" });
    }
    void this.flush();
  }

  /**
   * Settles a conflict by keeping this tab's version: saved on top of the other one, which stays in the
   * history, so nothing is lost.
   */
  async keepMine(): Promise<boolean> {
    if (this.state.kind !== "conflict") return false;
    const server = this.state.server;
    this.version = server.version;
    this.stored = this.deps.contentOf(server) ?? this.stored;
    this.unacknowledged = [];
    this.deps.onStored?.(server);
    this.unsaved ??= this.stored;
    this.set({ kind: "pending" });
    return this.flush();
  }

  /**
   * Settles a conflict by taking the other version: this tab's is saved first, so it stays in the
   * history, then the other is put back on top of it. Resolves with the document as it then stands, or
   * null if a step failed: before mine was saved, the conflict stands and the choice is offered again;
   * after, the other version is what is left to send, so a retry carries out the student's choice.
   */
  async takeTheirs(): Promise<WriterDocument | null> {
    if (this.state.kind !== "conflict") return null;
    const server = this.state.server;
    const theirs = this.deps.contentOf(server);
    if (theirs === null) return null;
    const mine = this.unsaved;
    this.version = server.version;
    this.stored = theirs;
    this.unacknowledged = [];
    this.set({ kind: "saving" });
    let phase: "mine" | "theirs" = "mine";
    try {
      let latest = server;
      if (mine !== null && !this.deps.kind.same(mine, theirs)) {
        latest = await this.deps.save(mine, this.version);
        this.version = latest.version;
        phase = "theirs";
        latest = await this.deps.save(theirs, this.version);
        this.version = latest.version;
      }
      this.stored = this.deps.contentOf(latest) ?? theirs;
      this.unsaved = null;
      this.forgetKept();
      this.deps.onStored?.(latest);
      this.set({ kind: "saved", at: Date.now() });
      return latest;
    } catch (error) {
      if (phase === "theirs") {
        // Mine is in the history; what is left is the version the student chose, sent on retry.
        this.unsaved = theirs;
        this.offlineOrRefused(error);
      } else {
        // Nothing was settled: mine is still kept, and the choice is offered again.
        this.version = server.version;
        this.unsaved = mine;
        this.set({ kind: "conflict", server });
      }
      return null;
    }
  }

  /**
   * Starts again from a document the backend now holds (a suggestion accepted, a version restored, the
   * other side of a conflict): what the editor shows next is that, and it is saved. A save answered
   * after this belongs to content the editor no longer shows, and is ignored.
   */
  reset(document: WriterDocument, content: C) {
    this.clearTimers();
    this.epoch += 1;
    this.version = document.version;
    this.stored = content;
    this.unsaved = null;
    this.unacknowledged = [];
    this.failedRounds = 0;
    this.forgetKept();
    this.deps.onStored?.(document);
    this.set({ kind: "saved", at: Date.now() });
  }

  /** Keeps whatever is unsaved in the tab now: the page is being hidden, closed or left. */
  persist() {
    if (this.unsaved !== null) this.keep(this.unsaved);
  }

  private keep(content: C) {
    try {
      this.deps.storage?.setItem(
        this.deps.storageKey,
        JSON.stringify({ version: this.version, content } satisfies Kept<C>),
      );
    } catch {
      // Out of room in the tab: the change is still in the editor and is saved as usual; only a reload
      // before it is saved would lose it, which the page's leave warning covers.
    }
  }

  private forgetKept() {
    try {
      this.deps.storage?.removeItem(this.deps.storageKey);
    } catch {
      // Nothing kept to forget.
    }
  }

  private clearTimers() {
    if (this.pauseTimer !== null) clearTimeout(this.pauseTimer);
    if (this.maxTimer !== null) clearTimeout(this.maxTimer);
    this.pauseTimer = null;
    this.maxTimer = null;
  }

  /**
   * The screen is gone. Whatever is unsaved is kept in the tab at once, and sent: a change still
   * waiting, and one typed while a save was under way, after it. Then it stops listening, unless the
   * screen has started it again meanwhile (StrictMode).
   */
  dispose() {
    this.session += 1;
    const session = this.session;
    this.stopped = true;
    this.persist();
    const close = () => {
      if (session !== this.session) return;
      this.clearTimers();
      if (this.retryTimer !== null) clearTimeout(this.retryTimer);
      this.retryTimer = null;
      this.stopOnline?.();
      this.stopOnline = null;
    };
    if (this.state.kind === "conflict" || (this.unsaved === null && this.inFlight === null)) {
      close();
      return;
    }
    void this.flush().finally(close);
  }
}
