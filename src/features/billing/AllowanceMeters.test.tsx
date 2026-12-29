import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { I18nProvider } from "../../lib/i18n/I18nProvider";
import { usageSchema } from "../capabilities/api";
import { BillingI18n } from "./BillingI18n";

vi.mock("../../lib/sound/sound", () => ({ cue: () => undefined, soundInput: () => "mouse" }));

const { AllowanceMeters } = await import("./AllowanceMeters");

/**
 * An action is charged once it has finished, so a window, and extra credits, can be below zero until
 * the refill covers it (eulen-backend architecture §32.155). The backend reports those balances as
 * they are.
 */
const OVERDRAWN = usageSchema.parse({
  general: {
    pool: "general",
    remaining_5h: "-12.300000",
    remaining_5d: "-40.000000",
    capacity_5h: "100.000000",
    capacity_5d: "400.000000",
    fraction_remaining: "0",
    near: false,
  },
  web_search: {
    pool: "web_search",
    remaining_5h: "-3.500000",
    remaining_5d: "36.500000",
    capacity_5h: "14.000000",
    capacity_5d: "56.000000",
    fraction_remaining: "0",
    near: false,
  },
  overage_credits: "-1.700000",
});

describe("the allowance below zero", () => {
  it("draws a window that is below zero as fully used, never past it", () => {
    const { container } = render(
      <I18nProvider locale="en">
        <BillingI18n>
          <AllowanceMeters usage={OVERDRAWN} />
        </BillingI18n>
      </I18nProvider>,
    );

    for (const name of ["Messages", "Web searches"]) {
      const meter = screen.getByRole("meter", { name });
      expect(meter).toHaveAttribute("aria-valuenow", "1");
      expect(meter).toHaveAttribute("aria-valuemax", "1");
    }
    // Each pool, then its 5-hour and its 5-day window, as a screen reader hears them.
    const said = [...container.querySelectorAll("[aria-valuetext]")].map((meter) =>
      meter.getAttribute("aria-valuetext"),
    );
    expect(said).toEqual([
      "100% of 100% (100%), 0% left",
      "100% of 100%, Full",
      "100% of 100%, Full",
      "100% of 100% (100%), 0% left",
      "100% of 100%, Full",
      // The window still in hand reads as it is: 36.5 of 56 left is 35% used.
      "35% of 100%",
    ]);
    expect(screen.getAllByText("You’ve used all of your allowance")).toHaveLength(2);
  });
});
