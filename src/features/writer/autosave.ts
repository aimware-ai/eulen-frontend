import { ApiError, backgroundDelay, BACKGROUND_ROUNDS } from "../../lib/api";
import { logger } from "../../lib/log/log";
import type { WriterDocument } from "./api";
import {
  type ContentProblem,
  contentProblem,
  type DocContent,
  docContentSchema,
  sameContent,
} from "./content";

/**
 * Saving a document as the student writes (31-writer-architecture.md §7): no Save button to forget,
 * and a status that is always true. A change is saved after a short pause in typing, and at least
 * every few seconds while typing goes on; until the backend has it, it is kept in the tab (`unsaved.ts`).
 * Every save names the version it was edited from (`If-Match`), so a change made elsewhere meanwhile is
 * met as a conflict the student settles, never overwritten. Pure state and timers, no React: the screen
 * subscribes (`useSyncExternalStore`), and a save under way finishes even after the screen is left.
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

export interface AutosaveDeps {
  /** Saves `content` against `version`; resolves with the document as stored. */
  save: (content: DocContent, version: number) => Promise<WriterDocument>;
  /** The document as the backend holds it now. */
  fetch: () => Promise<WriterDocument>;
  /** The content of a document as this editor reads it, or null where it cannot. */
  contentOf: (document: WriterDocument) => DocContent | null;
  /** Where unsaved writing is kept until it is saved (`sessionStorage`), and under which key. */
  storage: Storage | null;
  storageKey: string;
  /** Whether the device reports a connection. */
  online: () => boolean;
  /** Subscribes to the device coming back online. */
  onOnline: (listener: () => void) => () => void;
}

/** How long typing must pause before a save, and the longest a change waits while typing goes on. */
export const PAUSE_MS = 1_500;
export const MAX_WAIT_MS = 10_000;

interface Kept {
  version: number;
  content: DocContent;
}

/** Unsaved writing a previous visit in this tab left, if any. */
export function readKept(storage: Storage | null, key: string): Kept | null {
  if (storage === null) return null;
  try {
    const raw = storage.getItem(key);
    if (raw === null) return null;
    const value: unknown = JSON.parse(raw);
    if (typeof value === "object" && value !== null && "version" in value && "content" in value) {
      const content = docContentSchema.safeParse(value.content);
      if (typeof value.version === "number" && content.success) {
        return { version: value.version, content: content.data };
      }
    }
  } catch {
    // Unreadable: nothing to restore, and it is replaced by the next change.
  }
  return null;
}

export class Autosave {
  private state: SaveState = { kind: "saved", at: null };
  private readonly listeners = new Set<() => void>();
  /** The version of the document the editor's content was edited from. */
  private version: number;
  /** What the backend holds at `version`, as far as this tab knows. */
  private saved: DocContent;
  /** The editor's latest content, when it differs from `saved`. */
  private unsaved: DocContent | null = null;
  private pauseTimer: ReturnType<typeof setTimeout> | null = null;
  private maxTimer: ReturnType<typeof setTimeout> | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private failedRounds = 0;
  private inFlight: Promise<void> | null = null;
  private readonly stopOnline: () => void;
  private disposed = false;

  constructor(
    private readonly deps: AutosaveDeps,
    initial: { version: number; content: DocContent },
  ) {
    this.version = initial.version;
    this.saved = initial.content;
    this.stopOnline = deps.onOnline(() => {
      if (this.state.kind === "offline") this.retryNow();
    });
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

  /** Whether everything is saved. */
  isClean(): boolean {
    return this.unsaved === null && this.inFlight === null;
  }

  private set(state: SaveState) {
    this.state = state;
    for (const listener of this.listeners) listener();
  }

  /** The editor changed: keep the change, and save it after the pause. */
  edit(content: DocContent) {
    if (this.disposed) return;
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
    while (!this.disposed) {
      if (this.inFlight !== null) {
        await this.inFlight;
        continue;
      }
      if (this.unsaved === null) return this.state.kind === "saved";
      if (this.state.kind === "conflict") return false;
      const sent = this.unsaved;
      // Kept in the tab before it is sent, so a failure or a reload meanwhile loses none of it.
      this.keep(sent);
      const problem = contentProblem(sent);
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
    return false;
  }

  private async send(sent: DocContent): Promise<void> {
    this.set({ kind: "saving" });
    try {
      const document = await this.deps.save(sent, this.version);
      this.adopt(document, sent);
    } catch (error) {
      await this.failed(error, sent);
    }
  }

  /** The backend holds `sent` at the document's new version. */
  private adopt(document: WriterDocument, sent: DocContent) {
    this.version = document.version;
    this.saved = sent;
    this.failedRounds = 0;
    // The same object: nothing was typed while it was on its way.
    if (this.unsaved === sent) {
      this.unsaved = null;
      this.forgetKept();
    }
  }

  /** Keeps whatever is unsaved in the tab now: the page is being hidden or closed. */
  persist() {
    if (this.unsaved !== null) this.keep(this.unsaved);
  }

  private async failed(error: unknown, sent: DocContent): Promise<void> {
    if (error instanceof ApiError && error.status === 409 && error.code === "version_conflict") {
      // Someone saved first, or this tab's own earlier save arrived while its answer was lost. Read
      // what the backend holds: if it is what was sent, the save did happen.
      let server: WriterDocument;
      try {
        server = await this.deps.fetch();
      } catch (readError) {
        this.offlineOrRefused(readError);
        return;
      }
      const content = this.deps.contentOf(server);
      if (content !== null && sameContent(content, sent)) {
        this.adopt(server, sent);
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
    if (this.failedRounds < BACKGROUND_ROUNDS || this.deps.online()) {
      const delay = backgroundDelay(this.failedRounds);
      this.failedRounds += 1;
      this.retryTimer = setTimeout(() => this.retryNow(), delay);
    }
  }

  /** Tries the unsaved change again now (the device came back, or the student asked). */
  retryNow() {
    if (this.retryTimer !== null) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    if (this.disposed) return;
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
    this.saved = this.deps.contentOf(server) ?? { blocks: [] };
    this.unsaved ??= this.saved;
    this.set({ kind: "pending" });
    return this.flush();
  }

  /**
   * Settles a conflict by taking the other version: this tab's is saved first, so it stays in the
   * history, then the other is put back on top of it. Resolves with the document as it then stands, or
   * null if either step failed (the state says why).
   */
  async takeTheirs(): Promise<WriterDocument | null> {
    if (this.state.kind !== "conflict") return null;
    const server = this.state.server;
    const theirs = this.deps.contentOf(server);
    if (theirs === null) return null;
    const mine = this.unsaved;
    this.version = server.version;
    this.saved = theirs;
    this.unsaved = null;
    this.set({ kind: "saving" });
    try {
      let version = server.version;
      if (mine !== null && !sameContent(mine, theirs)) {
        version = (await this.deps.save(mine, version)).version;
        const restored = await this.deps.save(theirs, version);
        this.version = restored.version;
        this.forgetKept();
        this.set({ kind: "saved", at: Date.now() });
        return restored;
      }
      this.forgetKept();
      this.set({ kind: "saved", at: Date.now() });
      return server;
    } catch (error) {
      // Mine is still kept in the tab; the student can choose again once the backend answers.
      this.unsaved = mine;
      await this.failed(error, mine ?? theirs);
      return null;
    }
  }

  /**
   * Starts again from a document the backend now holds (a suggestion accepted, a version restored, the
   * other side of a conflict): what the editor shows next is that, and it is saved.
   */
  reset(document: WriterDocument, content: DocContent) {
    this.clearTimers();
    this.version = document.version;
    this.saved = content;
    this.unsaved = null;
    this.failedRounds = 0;
    this.forgetKept();
    this.set({ kind: "saved", at: Date.now() });
  }

  private keep(content: DocContent) {
    try {
      this.deps.storage?.setItem(
        this.deps.storageKey,
        JSON.stringify({ version: this.version, content } satisfies Kept),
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
   * The screen is gone. A change still waiting is sent now, and a save under way finishes: leaving the
   * page never drops writing. Nothing is sent after that.
   */
  dispose() {
    if (this.disposed) return;
    if (this.unsaved !== null && this.state.kind !== "conflict" && this.inFlight === null) {
      void this.flush().finally(() => this.close());
      return;
    }
    this.close();
  }

  private close() {
    this.disposed = true;
    this.clearTimers();
    if (this.retryTimer !== null) clearTimeout(this.retryTimer);
    this.stopOnline();
    this.listeners.clear();
  }
}
