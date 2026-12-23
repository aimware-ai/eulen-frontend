import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { flushSync } from "react-dom";
import { expect, it } from "vitest";
import { ComposerFieldProvider, useComposerField } from "./focus";
import { useComposerWriting } from "./writing";

const heard: string[] = [];

function Field() {
  const field = useComposerField();
  const [value, setValue] = useState("");
  return (
    <textarea
      ref={field}
      aria-label="Message"
      value={value}
      onChange={(event) => {
        heard.push("field");
        setValue(event.currentTarget.value);
      }}
    />
  );
}

function Character() {
  if (useComposerWriting()) heard.push("character");
  return null;
}

it("hears typing after the field has reported it, so no redraw comes before the words are kept", () => {
  render(
    <ComposerFieldProvider>
      <Field />
      <Character />
    </ComposerFieldProvider>,
  );
  const field = screen.getByRole("textbox", { name: "Message" });
  field.focus();
  // A browser lets React draw between one listener and the next; jsdom does not, so this does. Drawn
  // before the field reports its words, a composer with anything else to draw is emptied of them.
  field.addEventListener("input", () => flushSync(() => undefined));
  fireEvent.input(field, { target: { value: "Why do leaves change colour?" } });
  expect(heard[0]).toBe("field");
  expect(heard).toContain("character");
  expect(field).toHaveValue("Why do leaves change colour?");
});
