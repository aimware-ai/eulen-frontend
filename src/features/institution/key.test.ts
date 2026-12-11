import { afterEach, describe, expect, it, vi } from "vitest";
import {
  forgetKey,
  forgetKeyWhenSessionEnds,
  keepKey,
  keyFor,
  keepKeyFromFragment,
  keyLink,
  markKeyOffered,
  normalizeKey,
  shouldOfferKey,
  waitingKey,
} from "./key";

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse("2026-12-10T09:00:00Z");

afterEach(() => {
  forgetKey();
  vi.restoreAllMocks();
});

describe("normalizeKey", () => {
  it("reads case, spaces, dashes and other separators as presentation, grouping in fives", () => {
    expect(normalizeKey(" abcde fghjk-lmnpq_rstuv.wxyz2 3456 7 ")).toBe(
      "ABCDE-FGHJK-LMNPQ-RSTUV-WXYZ2-34567",
    );
    expect(normalizeKey("ABCDE-FGHJK")).toBe("ABCDE-FGHJK");
    expect(normalizeKey("   ")).toBe("");
  });

  it("reads Arabic-Indic and Extended Arabic-Indic digits as Latin ones", () => {
    expect(normalizeKey("ab٢٣٤cd")).toBe("AB234-CD");
    expect(normalizeKey("۵۶۷۸۹")).toBe("56789");
  });

  it("drops what a key is never made of (0, 1, I, O), as the backend does", () => {
    expect(normalizeKey("AB0C1-DIOE")).toBe("ABCDE");
  });

  it("reads full-width letters as their plain forms", () => {
    expect(normalizeKey("ＡＢＣ")).toBe("ABC");
  });
});

describe("the key waiting in this browser", () => {
  it("keeps a link's key from its fragment, decoded and normalized, not yet offered", () => {
    keepKeyFromFragment("#abcde%20fghjk", NOW);
    expect(waitingKey(NOW)).toEqual({ key: "ABCDE-FGHJK", offered: false, email: null });
  });

  it("keeps a malformed escape as its characters rather than failing", () => {
    keepKeyFromFragment("#abc%zz", NOW);
    expect(waitingKey(NOW)?.key).toBe("ABCZZ");
  });

  it("keeps nothing for an empty fragment or field", () => {
    keepKeyFromFragment("#", NOW);
    keepKey(" - ", NOW);
    expect(waitingKey(NOW)).toBeNull();
  });

  it("lets the newest key replace any other", () => {
    keepKey("AAAAA", NOW);
    keepKey("BBBBB", NOW + 1);
    expect(waitingKey(NOW + 2)?.key).toBe("BBBBB");
  });

  it("forgets a key after a day, and one dated in the future", () => {
    keepKey("AAAAA", NOW);
    expect(waitingKey(NOW + DAY)?.key).toBe("AAAAA");
    expect(waitingKey(NOW + DAY + 1)).toBeNull();
    keepKey("AAAAA", NOW);
    expect(waitingKey(NOW - 1)).toBeNull();
  });

  it("forgets what isn't a kept key", () => {
    window.localStorage.setItem("eulen.activation-key", "{not json");
    expect(waitingKey(NOW)).toBeNull();
    window.localStorage.setItem("eulen.activation-key", JSON.stringify({ key: 1 }));
    expect(waitingKey(NOW)).toBeNull();
    expect(window.localStorage.getItem("eulen.activation-key")).toBeNull();
  });

  it("waits in memory for the page's life when storage is refused", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("refused", "QuotaExceededError");
    });
    keepKey("ccccc", NOW);
    expect(waitingKey(NOW)?.key).toBe("CCCCC");
    forgetKey();
    expect(waitingKey(NOW)).toBeNull();
  });
});

describe("offering the key once (I5)", () => {
  const LINA = "user-lina";

  it("sends a signed-in address to /activate until the key is offered, then never again", () => {
    keepKey("ABCDE", NOW);
    expect(shouldOfferKey("/", LINA, NOW)).toBe(true);
    expect(shouldOfferKey("/settings", LINA, NOW)).toBe(true);
    expect(shouldOfferKey("/activate", LINA, NOW)).toBe(false);
    markKeyOffered(LINA, NOW);
    expect(waitingKey(NOW)).toEqual({ key: "ABCDE", offered: true, email: null });
    expect(shouldOfferKey("/", LINA, NOW)).toBe(false);
  });

  it("offers nothing when no key waits", () => {
    expect(shouldOfferKey("/", LINA, NOW)).toBe(false);
  });

  it("offers a new key brought after an earlier one was offered", () => {
    keepKey("AAAAA", NOW);
    markKeyOffered(LINA, NOW);
    keepKey("BBBBB", NOW + 1);
    expect(shouldOfferKey("/", LINA, NOW + 1)).toBe(true);
  });

  it("stops offering once offered even when storage refuses the write (no loop back to /activate)", () => {
    keepKey("ABCDE", NOW);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("refused", "QuotaExceededError");
    });
    markKeyOffered(LINA, NOW);
    expect(shouldOfferKey("/", LINA, NOW)).toBe(false);
    expect(keyFor({ userId: LINA }, NOW)?.key).toBe("ABCDE");
  });
});

describe("one person's key (I17)", () => {
  it("is never shown to another account once offered, and is forgotten there", () => {
    keepKey("ABCDE", NOW);
    markKeyOffered("user-lina", NOW);
    expect(keyFor({ userId: "user-lina" }, NOW)?.key).toBe("ABCDE");
    expect(keyFor({ userId: "user-omar" }, NOW)).toBeNull();
    expect(waitingKey(NOW)).toBeNull();
  });

  it("is only for the address typed with it at sign-up, in any case", () => {
    keepKey("ABCDE", NOW, " Lina@Example.edu ");
    expect(waitingKey(NOW)?.email).toBe("lina@example.edu");
    expect(keyFor({ userId: "u", email: "LINA@example.edu" }, NOW)?.key).toBe("ABCDE");
    expect(keyFor({ userId: "u", email: "omar@example.edu" }, NOW)).toBeNull();
    expect(waitingKey(NOW)).toBeNull();
  });

  it("is forgotten when a session ends for any reason, or becomes another account's", () => {
    type State =
      { status: "pending" } | { status: "signed_out" } | { status: "signed_in"; userId: string };
    let state: State = { status: "pending" };
    const listeners = new Set<(next: State) => void>();
    const session = {
      getState: () => state,
      subscribe: (listener: (next: State) => void) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    };
    const set = (next: State) => {
      state = next;
      for (const listener of listeners) listener(next);
    };
    const stop = forgetKeyWhenSessionEnds(session);

    keepKey("ABCDE");
    set({ status: "signed_in", userId: "lina" });
    expect(waitingKey()?.key).toBe("ABCDE");
    // Refused or expired, not asked for: still forgotten.
    set({ status: "signed_out" });
    expect(waitingKey()).toBeNull();

    set({ status: "signed_in", userId: "lina" });
    keepKey("FGHJK");
    set({ status: "signed_in", userId: "omar" });
    expect(waitingKey()).toBeNull();
    stop();
  });
});

describe("keyLink", () => {
  it("carries the key in the fragment, never the query", () => {
    expect(keyLink("ABCDE-FGHJK", "https://eulen.test")).toBe("https://eulen.test/key#ABCDE-FGHJK");
  });
});
