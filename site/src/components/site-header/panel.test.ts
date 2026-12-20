import { describe, expect, it } from "vitest";
import { CLOSED, type PanelEvent, panelReducer } from "./panel";

function after(...events: PanelEvent["type"][]) {
  return events.reduce((state, type) => panelReducer(state, { type }), CLOSED);
}

describe("Product's panel", () => {
  it("opens on a press and closes on the next", () => {
    expect(after("press")).toEqual({ open: true, by: "press" });
    expect(after("press", "press")).toEqual(CLOSED);
  });

  it("opens when a pointer rests on Product, and stays open when it is then pressed", () => {
    expect(after("hover")).toEqual({ open: true, by: "hover" });
    expect(after("hover", "press")).toEqual({ open: true, by: "press" });
    expect(after("hover", "press", "press")).toEqual(CLOSED);
  });

  it("does not let a resting pointer change a panel a press opened", () => {
    expect(after("press", "hover")).toEqual({ open: true, by: "press" });
  });

  it("closes when the pointer leaves, and when dismissed, however it was opened", () => {
    expect(after("hover", "leave")).toEqual(CLOSED);
    expect(after("press", "leave")).toEqual(CLOSED);
    expect(after("hover", "dismiss")).toEqual(CLOSED);
    expect(after("press", "dismiss")).toEqual(CLOSED);
  });

  it("leaves a closed panel closed", () => {
    expect(after("leave")).toBe(CLOSED);
    expect(after("dismiss")).toBe(CLOSED);
  });
});
