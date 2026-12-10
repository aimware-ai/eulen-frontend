import { afterEach, describe, expect, it, vi } from "vitest";
import {
  forgetKey,
  keepKey,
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

  it("reads full-width letters as their plain forms", () => {
    expect(normalizeKey("ＡＢＣ")).toBe("ABC");
  });
});

describe("the key waiting in this browser", () => {
  it("keeps a link's key from its fragment, decoded and normalized, not yet offered", () => {
    keepKeyFromFragment("#abcde%20fghjk", NOW);
    expect(waitingKey(NOW)).toEqual({ key: "ABCDE-FGHJK", offered: false });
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
  it("sends a signed-in address to /activate until the key is offered, then never again", () => {
    keepKey("ABCDE", NOW);
    expect(shouldOfferKey("/", NOW)).toBe(true);
    expect(shouldOfferKey("/settings", NOW)).toBe(true);
    expect(shouldOfferKey("/activate", NOW)).toBe(false);
    markKeyOffered(NOW);
    expect(waitingKey(NOW)).toEqual({ key: "ABCDE", offered: true });
    expect(shouldOfferKey("/", NOW)).toBe(false);
  });

  it("offers nothing when no key waits", () => {
    expect(shouldOfferKey("/", NOW)).toBe(false);
  });

  it("offers a new key brought after an earlier one was offered", () => {
    keepKey("AAAAA", NOW);
    markKeyOffered(NOW);
    keepKey("BBBBB", NOW + 1);
    expect(shouldOfferKey("/", NOW + 1)).toBe(true);
  });
});

describe("keyLink", () => {
  it("carries the key in the fragment, never the query", () => {
    expect(keyLink("ABCDE-FGHJK", "https://eulen.test")).toBe("https://eulen.test/key#ABCDE-FGHJK");
  });
});
