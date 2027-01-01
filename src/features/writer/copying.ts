import { createPlatePlugin } from "platejs/react";

/** What the editor says about the text rather than what the student wrote: unseen words, and badges. */
const SAID = ".eulen-visually-hidden, .eulen-source-retracted-mark, .eulen-badge";

/**
 * The words under `node`, a line for each block as it is drawn. The editor's own rules (slate-dom's
 * `getPlainText`), which it does not export: its spacers are not text, and an object inside a line does
 * not break it. An item of a list also ends its line, where the editor's would run references together.
 */
function plainText(node: Node): string {
  if (node instanceof Text) return node.data;
  if (!(node instanceof Element) || node.matches("[data-slate-spacer], [data-slate-zero-width]")) {
    return "";
  }
  if (node.tagName === "BR") return "\n";
  const text = [...node.childNodes].map(plainText).join("");
  if (node.closest("[data-slate-inline='true']") !== null) return text;
  const { display } = getComputedStyle(node);
  if (display === "list-item") return text.endsWith("\n") ? text : `${text.trimEnd()}\n`;
  return display === "block" ? `${text}\n` : text;
}

/**
 * Copying and cutting take the student's text alone. The editor copies what the page holds, so the words
 * Eulen adds to it ("Retracted paper", "Edit formula") would be pasted into the student's essay
 * elsewhere, some of them never seen on the page.
 */
export const CopyPlugin = createPlatePlugin({ key: "writerCopy" }).overrideEditor(
  ({ tf: { setFragmentData } }) => ({
    transforms: {
      setFragmentData(data, origin) {
        setFragmentData(data, origin);
        const html = data.getData("text/html");
        if (html === "") return;
        // A template, unlike a page, keeps a table's cells copied without their table.
        const template = document.createElement("template");
        template.innerHTML = html;
        const copied = template.content;
        for (const each of copied.querySelectorAll(SAID)) each.remove();
        data.setData("text/html", template.innerHTML);
        // Measured in the page, unseen, since a block is known by how it is drawn.
        const held = document.createElement("div");
        held.hidden = true;
        held.append(copied);
        document.body.append(held);
        data.setData("text/plain", plainText(held));
        held.remove();
      },
    },
  }),
);
