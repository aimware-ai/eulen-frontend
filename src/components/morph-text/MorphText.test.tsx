import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MorphText } from "./MorphText";

function changedWords(container: HTMLElement): string[] {
  return [...container.querySelectorAll(".eulen-morph-word[data-changed]")].map(
    (word) => word.textContent ?? "",
  );
}

describe("MorphText", () => {
  it("gives assistive technology one plain string and hides the animated words", () => {
    const { container } = render(<MorphText text="Uploading Lecture 7.pdf" />);
    expect(container.querySelector(".eulen-visually-hidden")).toHaveTextContent(
      "Uploading Lecture 7.pdf",
    );
    expect(container.querySelector(".eulen-morph-visual")).toHaveAttribute("aria-hidden", "true");
  });

  it("shimmers only the drawn words, and only when asked", () => {
    const { container, rerender } = render(<MorphText text="Exporting your summary" />);
    expect(container.querySelector("[data-shimmer]")).toBeNull();
    rerender(<MorphText text="Exporting your summary" shimmer />);
    expect(container.querySelector(".eulen-morph-visual")).toHaveAttribute("data-shimmer", "loop");
    expect(container.querySelector(".eulen-visually-hidden")).not.toHaveAttribute("data-shimmer");
  });

  it("animates nothing on first render", () => {
    const { container } = render(<MorphText text="Exporting your summary" />);
    expect(changedWords(container)).toEqual([]);
  });

  it("animates only the words that changed, staggered in reading order", () => {
    const { container, rerender } = render(<MorphText text="Uploading Lecture 7.pdf" />);
    rerender(<MorphText text="Uploaded Lecture 7.pdf" />);
    expect(changedWords(container)).toEqual(["Uploaded"]);

    rerender(<MorphText text="Couldn’t upload Lecture 7.pdf" />);
    const changed = [...container.querySelectorAll(".eulen-morph-word[data-changed]")];
    expect(changed.map((word) => word.getAttribute("data-stagger"))).toEqual(["0", "1", "2", "3"]);
  });

  it("splits Arabic only at spaces, so letters stay joined", () => {
    const { container, rerender } = render(<MorphText text="جارٍ رفع الملف" />);
    rerender(<MorphText text="تم رفع الملف" />);
    expect(changedWords(container)).toEqual(["تم"]);
    expect(container.querySelector(".eulen-visually-hidden")).toHaveTextContent("تم رفع الملف");
  });
});
