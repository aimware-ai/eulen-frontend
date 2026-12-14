import { describe, expect, it } from "vitest";
import { createDraftsStore, draftsStorageKey, EMPTY_DRAFT, NEW_DRAFT } from "./store";

const USER = "user-1";

/** A `Storage` held in memory, as `sessionStorage` is in a tab. */
function memoryStorage(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial));
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, value),
  };
}

describe("drafts", () => {
  it("keeps one draft per thread, and forgets one that is emptied", () => {
    const store = createDraftsStore(USER, memoryStorage());
    store.getState().update("t1", (draft) => ({ ...draft, text: "Hello" }));
    store.getState().update(NEW_DRAFT, (draft) => ({ ...draft, text: "New" }));
    expect(store.getState().drafts["t1"]?.text).toBe("Hello");
    expect(store.getState().drafts[NEW_DRAFT]?.text).toBe("New");

    store.getState().update("t1", () => EMPTY_DRAFT);
    expect(store.getState().drafts["t1"]).toBeUndefined();
  });

  it("moves the new chat's draft to the thread its first message made", () => {
    const store = createDraftsStore(USER, memoryStorage());
    store.getState().update(NEW_DRAFT, (draft) => ({ ...draft, text: "First" }));
    store.getState().move(NEW_DRAFT, "t1");
    expect(store.getState().drafts[NEW_DRAFT]).toBeUndefined();
    expect(store.getState().drafts["t1"]?.text).toBe("First");
  });

  it("keeps the words across a reload in the tab, and a file on its way can then only be removed", () => {
    const storage = memoryStorage();
    const first = createDraftsStore(USER, storage);
    first.getState().update("t1", (draft) => ({
      ...draft,
      text: "Read this",
      attachments: [
        {
          localId: "f1",
          name: "notes.pdf",
          size: 10,
          mime: "application/pdf",
          stage: "uploading",
          progress: 0.4,
          serverId: "s1",
          failure: null,
        },
        {
          localId: "f2",
          name: "done.pdf",
          size: 10,
          mime: "application/pdf",
          stage: "uploaded",
          progress: null,
          serverId: "s2",
          failure: null,
        },
      ],
    }));

    const reloaded = createDraftsStore(USER, storage);
    const draft = reloaded.getState().drafts["t1"];
    expect(draft?.text).toBe("Read this");
    expect(
      draft?.attachments.map((file) => [file.localId, file.stage, file.failure?.kind]),
    ).toEqual([
      ["f1", "failed", "interrupted"],
      ["f2", "uploaded", undefined],
    ]);
  });

  it("drops a stored draft that is not in the shape a draft has", () => {
    const storage = memoryStorage({
      [draftsStorageKey(USER)]: JSON.stringify({
        state: { drafts: { t1: { text: 5 }, t2: { ...EMPTY_DRAFT, text: "Kept" } } },
        version: 0,
      }),
    });
    const store = createDraftsStore(USER, storage);
    expect(Object.keys(store.getState().drafts)).toEqual(["t2"]);
  });

  it("keeps several sources across a reload, and the course with none", () => {
    const storage = memoryStorage();
    const first = createDraftsStore(USER, storage);
    first.getState().update("t1", (draft) => ({
      ...draft,
      scope: {
        kind: "library_item",
        items: [
          { id: "l1", label: "Campbell Biology" },
          { id: "l2", label: "Enzyme kinetics" },
        ],
      },
    }));
    first.getState().update("t2", (draft) => ({
      ...draft,
      scope: { kind: "course_context", items: [] },
    }));

    const reloaded = createDraftsStore(USER, storage).getState().drafts;
    expect(reloaded["t1"]?.scope?.items.map((item) => item.id)).toEqual(["l1", "l2"]);
    expect(reloaded["t2"]?.scope).toEqual({ kind: "course_context", items: [] });
  });

  it("reads a draft kept with one source as narrowed to that source, words and all", () => {
    const storage = memoryStorage({
      [draftsStorageKey(USER)]: JSON.stringify({
        state: {
          drafts: {
            t1: {
              ...EMPTY_DRAFT,
              text: "Explain figure 3",
              scope: { kind: "attachment", id: "f1", label: "Lecture 7.pdf" },
            },
          },
        },
        version: 0,
      }),
    });
    const draft = createDraftsStore(USER, storage).getState().drafts["t1"];
    expect(draft?.text).toBe("Explain figure 3");
    expect(draft?.scope).toEqual({
      kind: "attachment",
      items: [{ id: "f1", label: "Lecture 7.pdf" }],
    });
  });

  it("changes one file wherever its draft is, and clears everything on sign-out", () => {
    const store = createDraftsStore(USER, memoryStorage());
    store.getState().update(NEW_DRAFT, (draft) => ({
      ...draft,
      attachments: [
        {
          localId: "f1",
          name: "a.txt",
          size: 1,
          mime: "text/plain",
          stage: "hashing",
          progress: null,
          serverId: null,
          failure: null,
        },
      ],
    }));
    store.getState().move(NEW_DRAFT, "t1");
    store
      .getState()
      .updateAttachment("f1", (file) => ({ ...file, stage: "uploaded", serverId: "s1" }));
    expect(store.getState().drafts["t1"]?.attachments[0]).toMatchObject({
      stage: "uploaded",
      serverId: "s1",
    });

    store.getState().clear();
    expect(store.getState().drafts).toEqual({});
  });
});
