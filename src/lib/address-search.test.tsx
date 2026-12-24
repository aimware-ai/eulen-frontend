import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAddressSearch } from "./address-search";

/** A field whose words go into an address the test moves, as the router would. */
function setup(q = "") {
  const send = vi.fn<(words: string) => void>();
  const hook = renderHook((at: string) => useAddressSearch(at, send), { initialProps: q });
  return {
    send,
    typed: () => hook.result.current[0],
    type: (words: string) => {
      act(() => {
        hook.result.current[1](words);
      });
    },
    rest: () => {
      act(() => {
        vi.advanceTimersByTime(300);
      });
    },
    arrive: (words: string) => hook.rerender(words),
  };
}

describe("a search field whose words live in the address", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("sends the words once typing rests, trimmed, and leaves the field as typed", () => {
    const field = setup();
    field.type("cell ");
    expect(field.send).not.toHaveBeenCalled();
    field.rest();
    expect(field.send).toHaveBeenCalledExactlyOnceWith("cell");
    field.arrive("cell");
    expect(field.typed()).toBe("cell ");
  });

  it("keeps what was typed while its own words were on their way", () => {
    const field = setup();
    field.type("cell");
    field.rest();
    field.type("cells");
    field.arrive("cell");
    expect(field.typed()).toBe("cells");
    field.rest();
    expect(field.send).toHaveBeenLastCalledWith("cells");
  });

  it("follows the address when something else changes it, even back to words it once sent", () => {
    const field = setup();
    field.type("cell");
    field.rest();
    field.arrive("cell");
    field.arrive("");
    expect(field.typed()).toBe("");
    field.arrive("cell");
    expect(field.typed()).toBe("cell");
  });
});
