import { createPlatePlugin } from "platejs/react";

/**
 * What the editor says about the text rather than what the student wrote: unseen words, badges, notes,
 * and the places it keeps for the caret, which break a line in another app.
 */
const SAID =
  ".eulen-visually-hidden, .eulen-source-retracted-mark, .eulen-badge, .eulen-writer-muted, [data-slate-spacer]";

/**
 * Leaves in `copied` what another app should read. A formula is its TeX, as the student wrote it: drawn,
 * it is the same formula three times over, two of them unseen here. A diagram is its source as the
 * document holds it, without the words of its controls: its picture is the server's, in two colours, one
 * of them unseen. Both are read from left to right, inside Arabic text too.
 */
function asWritten(copied: Element): void {
  for (const each of copied.querySelectorAll(SAID)) each.remove();
  for (const formula of copied.querySelectorAll(".eulen-formula")) {
    const tex = formula.querySelector("annotation") ?? formula;
    const written = document.createElement(formula.hasAttribute("data-display") ? "p" : "span");
    written.dir = "ltr";
    written.textContent = tex.textContent;
    (formula.closest("button") ?? formula).replaceWith(written);
  }
  for (const diagram of copied.querySelectorAll<HTMLElement>(".eulen-writer-diagram-figure")) {
    const source = document.createElement("pre");
    source.dir = "ltr";
    source.textContent = diagram.dataset["spec"] ?? "";
    diagram.replaceWith(source);
  }
}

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
 *
 * They are taken out of the editor's own copy, which it holds unseen at the end of the page while it
 * writes the clipboard (slate-dom's `setFragmentData`). Reading its HTML back would be refused: the
 * page's policy lets no string become HTML (`lib/security/trusted-types.ts`).
 *
 * The HTML also carries the text as the editor holds it, which a paste in Firefox is read from
 * (`pasting.ts`). Where the selection ends in an object, a citation among them, the editor marks a
 * copy it then throws away, so the mark is put back.
 *
 * Where the selection starts in an object, the editor copies from the caret's place in it, which here
 * comes after what the object shows: the object would say nothing in another app, so it is copied whole.
 */
export const CopyPlugin = createPlatePlugin({ key: "writerCopy" }).overrideEditor(
  ({ editor, tf: { setFragmentData } }) => ({
    transforms: {
      setFragmentData(data, origin) {
        let held: Element | null = null;
        let fragment = "";
        const clipboard = {
          setData(type: string, value: string) {
            if (type === "application/x-slate-fragment") fragment = value;
            if (type === "text/html" && document.body.lastElementChild?.innerHTML === value) {
              held = document.body.lastElementChild;
              const at = editor.selection && editor.api.start(editor.selection);
              const first = at ? editor.api.void({ at }) : undefined;
              const whole = first && editor.api.toDOMNode(first[0])?.cloneNode(true);
              if (whole instanceof Element) {
                for (const each of whole.querySelectorAll("[data-slate-zero-width]")) each.remove();
                held.querySelector('[data-slate-void="true"]')?.replaceWith(whole);
              }
              asWritten(held);
              if (held.querySelector("[data-slate-fragment]") === null) {
                held.firstElementChild?.setAttribute("data-slate-fragment", fragment);
              }
              data.setData(type, held.innerHTML);
            } else if (type === "text/plain" && held !== null) {
              data.setData(type, plainText(held));
            } else {
              data.setData(type, value);
            }
          },
        };
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the editor only writes to it.
        setFragmentData(clipboard as DataTransfer, origin);
      },
    },
  }),
);
