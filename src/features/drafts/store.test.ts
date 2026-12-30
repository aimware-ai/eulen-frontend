import { describe, expect, it } from "vitest";
import {
  createDraftsStore,
  type Draft,
  type DraftAttachment,
  draftsStorageKey,
  EMPTY_DRAFT,
  leftAfter,
  NEW_DRAFT,
  withQuestion,
  withRefused,
} from "./store";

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

/** A file the backend has. */
const file = (localId: string): DraftAttachment => ({
  localId,
  name: `${localId}.pdf`,
  size: 10,
  mime: "application/pdf",
  stage: "uploaded",
  progress: null,
  serverId: `s-${localId}`,
  failure: null,
});

describe("what was sent and waits", () => {
  const taken: Draft = { ...EMPTY_DRAFT, text: "Next", skills: { study_method: "teach-back" } };

  it("is remembered across a reload in the tab by the backend's id, until forgotten", () => {
    const storage = memoryStorage();
    const first = createDraftsStore(USER, storage);
    first.getState().keepWaiting("r1", "t1", taken);
    // A question asked from outside the field took nothing from the draft.
    first.getState().keepWaiting("r2", "t1", null);

    const reloaded = createDraftsStore(USER, storage);
    expect(reloaded.getState().waiting).toEqual({
      r1: { key: "t1", draft: taken },
      r2: { key: "t1", draft: null },
    });

    reloaded.getState().forgetWaiting("r1");
    reloaded.getState().forgetWaiting("unknown");
    expect(createDraftsStore(USER, storage).getState().waiting).toEqual({
      r2: { key: "t1", draft: null },
    });
  });

  it("goes with the drafts on sign-out", () => {
    const store = createDraftsStore(USER, memoryStorage());
    store.getState().keepWaiting("r1", "t1", taken);
    store.getState().clear();
    expect(store.getState().waiting).toEqual({});
  });

  it("is empty for what an older version stored, and drops one not in its shape", () => {
    const older = memoryStorage({
      [draftsStorageKey(USER)]: JSON.stringify({
        state: { drafts: { t1: { ...EMPTY_DRAFT, text: "Kept" } } },
        version: 0,
      }),
    });
    const fromOlder = createDraftsStore(USER, older).getState();
    expect(fromOlder.waiting).toEqual({});
    expect(fromOlder.drafts["t1"]?.text).toBe("Kept");

    const damaged = memoryStorage({
      [draftsStorageKey(USER)]: JSON.stringify({
        state: {
          drafts: {},
          waiting: {
            r1: { key: "t1", draft: { text: 3 } },
            r2: { draft: null },
            r3: { key: "t1", draft: taken },
          },
        },
        version: 0,
      }),
    });
    expect(createDraftsStore(USER, damaged).getState().waiting).toEqual({
      r3: { key: "t1", draft: taken },
    });
  });
});

describe("what a send takes, and what stays", () => {
  const sent: Draft = {
    text: "What moves water?",
    attachments: [file("f1")],
    scope: { kind: "attachment", items: [{ id: "s-f1", label: "f1.pdf" }] },
    skills: { citation_style: "apa" },
    mode: "queue",
  };

  it("leaves nothing of a draft that was only sent", () => {
    expect(leftAfter(sent, sent)).toEqual(EMPTY_DRAFT);
  });

  it("keeps the words, files and choices added after it", () => {
    const scope = { kind: "course_context", items: [] } as const;
    const skills = { study_method: "teach-back" };
    const now: Draft = {
      ...sent,
      text: "What moves water? And salt?",
      attachments: [file("f1"), file("f2")],
      scope,
      skills,
    };
    expect(leftAfter(now, sent)).toEqual({
      text: "And salt?",
      attachments: [file("f2")],
      scope,
      skills,
      mode: "queue",
    });
  });

  it("keeps everything where the sent words themselves were changed", () => {
    expect(leftAfter({ ...sent, text: "What moves salt?" }, sent).text).toBe("What moves salt?");
  });

  it("puts a refused message back before what was written since", () => {
    expect(withRefused(EMPTY_DRAFT, sent)).toEqual(sent);
    const since = { ...EMPTY_DRAFT, text: "And salt?", attachments: [file("f2")] };
    expect(withRefused(since, sent)).toEqual({
      ...sent,
      text: "What moves water?\n\nAnd salt?",
      attachments: [file("f1"), file("f2")],
    });
  });

  it("never puts a follow-up question over words already there", () => {
    expect(withQuestion(EMPTY_DRAFT, "Why?").text).toBe("Why?");
    expect(withQuestion({ ...EMPTY_DRAFT, text: "Mine" }, "Why?").text).toBe("Mine");
  });
});
