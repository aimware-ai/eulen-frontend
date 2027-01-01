import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Turnstile } from "../../lib/auth";
import type { TurnstileOptions } from "../../lib/auth/turnstile";
import { type Captcha, CaptchaUnavailable, useCaptcha } from "./useCaptcha";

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

  it("gives up on a check that never finishes, but not on a person answering one", async () => {
    vi.useFakeTimers();
    try {
      const check: { options?: TurnstileOptions } = {};
      loadTurnstile.mockResolvedValue({
        ...passing(""),
        render: (_container, options) => {
          check.options = options;
          return "widget";
        },
      });
      const held = setup();
      const ask = async () => {
        const outcome = vi.fn<(result: unknown) => void>();
        act(() => {
          held.captcha?.token().then(outcome, outcome);
        });
        await act(() => Promise.resolve());
        return outcome;
      };

      const silent = await ask();
      await act(() => vi.advanceTimersByTimeAsync(30_000));
      expect(silent).toHaveBeenCalledWith(expect.any(CaptchaUnavailable));

      const answering = await ask();
      act(() => check.options?.["before-interactive-callback"]());
      await act(() => vi.advanceTimersByTimeAsync(120_000));
      expect(answering).not.toHaveBeenCalled();
      // Nor on a submit made while they are still answering.
      const later = await ask();
      await act(() => vi.advanceTimersByTimeAsync(120_000));
      expect(later).not.toHaveBeenCalled();
      await act(async () => check.options?.callback("token-2"));
      expect(answering).toHaveBeenCalledWith("token-2");
      expect(later).toHaveBeenCalledWith("token-2");

      // A question left unanswered brings a new check, which may itself never finish.
      const left = await ask();
      act(() => check.options?.["before-interactive-callback"]());
      await act(() => vi.advanceTimersByTimeAsync(120_000));
      act(() => check.options?.["timeout-callback"]());
      await act(() => vi.advanceTimersByTimeAsync(30_000));
      expect(left).toHaveBeenCalledWith(expect.any(CaptchaUnavailable));
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([
    [360, "flexible"],
    [290, "compact"],
  ])(
    "fits a column %i px wide (%s), though it has no width of its own yet",
    async (width, size) => {
      const column = vi
        .spyOn(HTMLElement.prototype, "clientWidth", "get")
        .mockImplementation(function (this: HTMLElement) {
          return this.tagName === "FORM" ? width : 0;
        });
      const draw = vi.fn<Turnstile["render"]>(() => "widget");
      loadTurnstile.mockResolvedValue({ ...passing(""), render: draw });
      setup();
      fireEvent.pointerDown(document.body);
      await act(() => Promise.resolve());
      expect(draw.mock.calls[0]?.[1].size).toBe(size);
      column.mockRestore();
    },
  );
});
