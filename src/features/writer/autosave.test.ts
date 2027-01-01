import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../lib/api";
import type { WriterDocument } from "./api";
import { Autosave, MAX_WAIT_MS, PAUSE_MS, readKept } from "./autosave";
import { type DocContent, DOC_KIND } from "./content";

const ID = "5f0c2b1e-9a77-4b8e-8c55-2d0d6c1b2a10";
const KEY = "eulen.writer.unsaved.user.doc";

const text = (words: string): DocContent => ({
  blocks: [{ type: "paragraph", runs: [{ text: words }] }],
});

function documentAt(version: number, content: DocContent): WriterDocument {
  return {
    id: ID,
    kind: "doc",
    title: "Notes",
    content,
    version,
    updated_at: "2026-12-10T10:00:00Z",
    course_id: null,
    retracted_sources: [],
  };
}

function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => void items.delete(key),
    setItem: (key, value) => void items.set(key, value),
  };
}

const conflict = () =>
  new ApiError("conflict", {
    kind: "http",
    status: 409,
    code: "version_conflict",
    retryable: false,
  });
const offline = () => new ApiError("offline", { kind: "network", retryable: true });

function setup(
  server: { version: number; content: DocContent } = { version: 1, content: text("a") },
) {
  const storage = memoryStorage();
  const onlineListeners = new Set<() => void>();
  const save = vi.fn<(content: DocContent, version: number) => Promise<WriterDocument>>(
    async (content, version) => {
      if (version !== server.version) throw conflict();
      server.version += 1;
      server.content = content;
      return documentAt(server.version, content);
    },
  );
  const fetch = vi.fn<() => Promise<WriterDocument>>(async () =>
    documentAt(server.version, server.content),
  );
  const autosave = new Autosave(
    {
      kind: DOC_KIND,
      save,
      fetch,
      contentOf: (stored) => DOC_KIND.parse(stored.content),
      storage,
      storageKey: KEY,
      online: () => true,
      onOnline: (listener) => {
        onlineListeners.add(listener);
        return () => onlineListeners.delete(listener);
      },
    },
    { version: server.version, content: server.content },
  );
  autosave.start();
  return {
    autosave,
    save,
    fetch,
    storage,
    server,
    comeOnline: () => onlineListeners.forEach((l) => l()),
  };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("saving as the student writes", () => {
  it("saves after a pause in typing, against the version it was edited from", async () => {
    const { autosave, save, storage } = setup();
    autosave.edit(text("ab"));
    expect(autosave.getState().kind).toBe("pending");
    autosave.persist();
    expect(readKept(storage, KEY, DOC_KIND.parse)).toEqual({ version: 1, content: text("ab") });
    await vi.advanceTimersByTimeAsync(PAUSE_MS);
    expect(save).toHaveBeenCalledWith(text("ab"), 1);
    expect(autosave.getState().kind).toBe("saved");
    expect(autosave.currentVersion()).toBe(2);
    expect(readKept(storage, KEY, DOC_KIND.parse)).toBeNull();
  });

  it("saves at least every few seconds while typing goes on", async () => {
    const { autosave, save } = setup();
    for (let elapsed = 0; elapsed < MAX_WAIT_MS; elapsed += PAUSE_MS / 2) {
      autosave.edit(text(`a${elapsed}`));
      await vi.advanceTimersByTimeAsync(PAUSE_MS / 2);
    }
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("sends only the latest of several changes made before the pause", async () => {
    const { autosave, save } = setup();
    autosave.edit(text("ab"));
    autosave.edit(text("abc"));
    await vi.advanceTimersByTimeAsync(PAUSE_MS * 2);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith(text("abc"), 1);
    expect(autosave.getState().kind).toBe("saved");
  });

  it("sends a change made while a save was under way once that save is done", async () => {
    const { autosave, save } = setup();
    autosave.edit(text("ab"));
    const flushed = autosave.flush();
    autosave.edit(text("abc"));
    await flushed;
    await vi.advanceTimersByTimeAsync(PAUSE_MS);
    expect(save.mock.calls.map(([content, version]) => [content, version])).toEqual([
      [text("ab"), 1],
      [text("abc"), 2],
    ]);
  });
});

describe("when saving fails", () => {
  it("keeps the change in the tab while offline, and sends it when the device is back", async () => {
    const { autosave, save, storage, comeOnline } = setup();
    save.mockRejectedValueOnce(offline());
    autosave.edit(text("ab"));
    await vi.advanceTimersByTimeAsync(PAUSE_MS);
    expect(autosave.getState().kind).toBe("offline");
    expect(readKept(storage, KEY, DOC_KIND.parse)?.content).toEqual(text("ab"));
    comeOnline();
    await vi.advanceTimersByTimeAsync(0);
    expect(autosave.getState().kind).toBe("saved");
    expect(readKept(storage, KEY, DOC_KIND.parse)).toBeNull();
  });

  it("treats a conflict with its own lost save as saved", async () => {
    const { autosave, save, server } = setup();
    // The save reaches the backend, but its answer is lost; the retry then meets its own version.
    save.mockImplementationOnce(async (content) => {
      server.version += 1;
      server.content = content;
      throw offline();
    });
    autosave.edit(text("ab"));
    await vi.advanceTimersByTimeAsync(PAUSE_MS);
    expect(autosave.getState().kind).toBe("offline");
    autosave.retryNow();
    await vi.advanceTimersByTimeAsync(0);
    expect(autosave.getState().kind).toBe("saved");
    expect(autosave.currentVersion()).toBe(2);
  });

  it("meets a change made elsewhere as a conflict, never overwriting it", async () => {
    const { autosave, server } = setup();
    server.version = 5;
    server.content = text("from another device");
    autosave.edit(text("mine"));
    await vi.advanceTimersByTimeAsync(PAUSE_MS);
    const state = autosave.getState();
    expect(state.kind).toBe("conflict");
    expect(server.content).toEqual(text("from another device"));
  });

  it("keeps mine on top of the other version, which stays in the history", async () => {
    const { autosave, save, server } = setup();
    server.version = 5;
    server.content = text("theirs");
    autosave.edit(text("mine"));
    await vi.advanceTimersByTimeAsync(PAUSE_MS);
    expect(await autosave.keepMine()).toBe(true);
    expect(save).toHaveBeenLastCalledWith(text("mine"), 5);
    expect(server.content).toEqual(text("mine"));
  });

  it("takes the other version after saving mine into the history first", async () => {
    const { autosave, save, server } = setup();
    server.version = 5;
    server.content = text("theirs");
    autosave.edit(text("mine"));
    await vi.advanceTimersByTimeAsync(PAUSE_MS);
    const result = await autosave.takeTheirs();
    expect(save.mock.calls.slice(-2).map(([content]) => content)).toEqual([
      text("mine"),
      text("theirs"),
    ]);
    expect(result?.version).toBe(7);
    expect(autosave.getState().kind).toBe("saved");
  });

  it("does not send what the backend would refuse, and says why", async () => {
    const { autosave, save } = setup();
    autosave.edit({ blocks: [{ type: "heading", level: 1, text: "x".repeat(600) }] });
    await vi.advanceTimersByTimeAsync(PAUSE_MS);
    expect(save).not.toHaveBeenCalled();
    expect(autosave.getState()).toMatchObject({
      kind: "refused",
      problem: { kind: "headingTooLong", position: 1 },
    });
  });

  it("stops on a refusal that repeating cannot clear", async () => {
    const { autosave, save } = setup();
    save.mockRejectedValueOnce(
      new ApiError("too large", {
        kind: "http",
        status: 413,
        code: "context_too_large",
        retryable: false,
      }),
    );
    autosave.edit(text("ab"));
    await vi.advanceTimersByTimeAsync(PAUSE_MS * 20);
    expect(save).toHaveBeenCalledTimes(1);
    expect(autosave.getState()).toMatchObject({ kind: "refused" });
  });
});

describe("what review found", () => {
  it("sends a change typed while a save was under way even when the screen is left meanwhile", async () => {
    const { autosave, save, storage } = setup();
    autosave.edit(text("ab"));
    void autosave.flush();
    autosave.edit(text("abc"));
    autosave.dispose();
    // Kept in the tab at once, before anything answers.
    expect(readKept(storage, KEY, DOC_KIND.parse)?.content).toEqual(text("abc"));
    await vi.advanceTimersByTimeAsync(0);
    expect(save.mock.calls.map(([content]) => content)).toEqual([text("ab"), text("abc")]);
    expect(readKept(storage, KEY, DOC_KIND.parse)).toBeNull();
  });

  it("keeps saving after StrictMode stops and starts it again", async () => {
    const { autosave, save } = setup();
    autosave.dispose();
    autosave.start();
    autosave.edit(text("ab"));
    await vi.advanceTimersByTimeAsync(PAUSE_MS);
    expect(save).toHaveBeenCalledWith(text("ab"), 1);
    expect(autosave.getState().kind).toBe("saved");
  });

  it("finds its own lost save behind a conflict even when more was typed since", async () => {
    const { autosave, save, server } = setup();
    save.mockImplementationOnce(async (content) => {
      server.version += 1;
      server.content = content;
      throw offline();
    });
    autosave.edit(text("ab"));
    await vi.advanceTimersByTimeAsync(PAUSE_MS);
    expect(autosave.getState().kind).toBe("offline");
    autosave.edit(text("abc"));
    autosave.retryNow();
    await vi.advanceTimersByTimeAsync(0);
    expect(autosave.getState().kind).toBe("saved");
    expect(server.content).toEqual(text("abc"));
    expect(autosave.currentVersion()).toBe(3);
  });

  it("offers the choice again when taking the other version fails before mine is saved", async () => {
    const { autosave, save, server } = setup();
    server.version = 5;
    server.content = text("theirs");
    autosave.edit(text("mine"));
    await vi.advanceTimersByTimeAsync(PAUSE_MS);
    save.mockRejectedValueOnce(offline());
    expect(await autosave.takeTheirs()).toBeNull();
    expect(autosave.getState().kind).toBe("conflict");
  });

  it("sends the other version on retry when taking it fails after mine is saved", async () => {
    const { autosave, save, server } = setup();
    server.version = 5;
    server.content = text("theirs");
    autosave.edit(text("mine"));
    await vi.advanceTimersByTimeAsync(PAUSE_MS);
    const real = save.getMockImplementation();
    let calls = 0;
    save.mockImplementation(async (content, version) => {
      calls += 1;
      if (calls === 2) throw offline();
      if (real === undefined) throw new Error("no save");
      return real(content, version);
    });
    expect(await autosave.takeTheirs()).toBeNull();
    expect(autosave.getState().kind).toBe("offline");
    autosave.retryNow();
    await vi.advanceTimersByTimeAsync(0);
    expect(server.content).toEqual(text("theirs"));
    expect(autosave.getState().kind).toBe("saved");
  });

  it("ignores a save answered after the editor started again from another version", async () => {
    const { autosave, save } = setup();
    const held: { answer?: (document: WriterDocument) => void } = {};
    save.mockImplementationOnce(
      () =>
        new Promise<WriterDocument>((resolve) => {
          held.answer = resolve;
        }),
    );
    autosave.edit(text("ab"));
    void autosave.flush();
    autosave.reset(documentAt(9, text("restored")), text("restored"));
    held.answer?.(documentAt(2, text("ab")));
    await vi.advanceTimersByTimeAsync(0);
    expect(autosave.currentVersion()).toBe(9);
    expect(autosave.storedContent()).toEqual(text("restored"));
  });
});

describe("leaving", () => {
  it("sends a change still waiting when the screen is left", async () => {
    const { autosave, save } = setup();
    autosave.edit(text("ab"));
    autosave.dispose();
    await vi.advanceTimersByTimeAsync(0);
    expect(save).toHaveBeenCalledWith(text("ab"), 1);
  });
});
