import { useEditorRef } from "platejs/react";
import type { OutlineEntry } from "./text";
import { useT } from "../words";

/**
 * The outline (37-writer-document-workspace.md §4.4): the document's headings, each a way to its place
 * in the text. It is made of the headings on the page and nothing else, so an outline with no entries
 * says how one comes to have them.
 */
export function Outline({
  entries,
  current,
}: {
  entries: readonly OutlineEntry[];
  /** The heading whose section the cursor is in, by its place among the blocks. */
  current: number | null;
}) {
  const t = useT();
  const editor = useEditorRef();
  const go = (entry: OutlineEntry) => {
    const block = editor.children[entry.index];
    if (block === undefined) return;
    // After the sheet (if any) has let go of focus: the cursor goes to the heading, and it is brought
    // to the top of the page's view. Instant, since a jump across a long document is not a journey.
    requestAnimationFrame(() => {
      const start = editor.api.start([entry.index]);
      if (start !== undefined) editor.tf.select(start);
      editor.tf.focus();
      editor.api.toDOMNode(block)?.scrollIntoView({ block: "start" });
    });
  };
  if (entries.length === 0) {
    return <p className="eulen-studio-outline-empty">{t("studio.outline.empty")}</p>;
  }
  return (
    <ul className="eulen-studio-outline-list">
      {entries.map((entry) => (
        <li key={entry.index}>
          <button
            type="button"
            className="eulen-studio-outline-item"
            // Choosing a heading closes the outline where it is a sheet (`Workspace`).
            data-start-go=""
            data-level={entry.level}
            aria-current={entry.index === current ? "location" : undefined}
            onClick={() => go(entry)}
          >
            {/* The heading's own direction for its words; the list keeps the interface's edge. */}
            {entry.text === "" ? t("studio.outline.untitled") : <bdi>{entry.text}</bdi>}
          </button>
        </li>
      ))}
    </ul>
  );
}
