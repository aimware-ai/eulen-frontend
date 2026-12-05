import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Turnstile } from "../../lib/auth";
import { type Captcha, useCaptcha } from "./useCaptcha";

const loadTurnstile = vi.hoisted(() => vi.fn<() => Promise<Turnstile>>());
vi.mock("../../lib/auth", () => ({ loadTurnstile }));

/** A check that answers at once with `token`. */
function passing(token: string): Turnstile {
  return {
    render: (_container, options) => {
      options.callback(token);
      return "widget";
    },
    reset: vi.fn<Turnstile["reset"]>(),
    remove: vi.fn<Turnstile["remove"]>(),
  };
}

function setup() {
  const held: { captcha?: Captcha } = {};
  function Form() {
    const captcha = useCaptcha();
    held.captcha = captcha;
    return <form>{captcha.widget}</form>;
  }
  render(<Form />);
  return held;
}

describe("the security check", () => {
  beforeEach(() => {
    // The check matches the device's appearance; jsdom has no media queries.
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query }));
    loadTurnstile.mockReset();
    loadTurnstile.mockResolvedValue(passing("token-1"));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("does not load while the page loads, only once the student first touches it", async () => {
    setup();
    await act(() => Promise.resolve());
    expect(loadTurnstile).not.toHaveBeenCalled();

    fireEvent.pointerDown(document.body);
    await act(() => Promise.resolve());
    expect(loadTurnstile).toHaveBeenCalledTimes(1);

    // Later interactions do not load it again.
    fireEvent.keyDown(document.body, { key: "a" });
    await act(() => Promise.resolve());
    expect(loadTurnstile).toHaveBeenCalledTimes(1);
  });

  it("starts the check itself when a submit asks for a token first, and answers it", async () => {
    const held = setup();
    let token: Promise<string> | undefined;
    act(() => {
      token = held.captcha?.token();
    });
    await expect(token).resolves.toBe("token-1");
    expect(loadTurnstile).toHaveBeenCalledTimes(1);
  });
});
