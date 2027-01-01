import { useQuery } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "../../components/button";
import { useApiClient } from "../../lib/api";
import { previewDiagram } from "../answer/api";
import { useT } from "./words";

/**
 * A diagram: the server's picture of its source (FRONTEND_TECH_STACK.md §3.6, never drawn by the
 * client), and the source itself under a disclosure, editable, so a student can correct what a diagram
 * says (31-writer-architecture.md §10.4). Where it cannot be drawn, the source is what is shown. Shared
 * by a document's diagram block (`schema.tsx`) and a slide's diagram (`SlidesEditor.tsx`).
 *
 * The source being edited starts from `spec`, and again when `spec` changes (an update, an undo).
 */
export function DiagramPicture({
  format,
  spec,
  readOnly,
  onUpdate,
}: {
  format: string;
  spec: string;
  readOnly: boolean;
  /** The student chose Update diagram with a source other than `spec`. */
  onUpdate: (spec: string) => void;
}) {
  const t = useT();
  const client = useApiClient();
  const [draft, setDraft] = useState(spec);
  const [from, setFrom] = useState(spec);
  if (from !== spec) {
    setFrom(spec);
    setDraft(spec);
  }
  const sourceId = useId();
  const preview = useQuery({
    queryKey: ["writer", "diagram", format, spec],
    queryFn: ({ signal }) => previewDiagram(client, format, spec, signal),
    staleTime: Number.POSITIVE_INFINITY,
    refetchInterval: (query) => {
      const data = query.state.data;
      return data?.status === "valid" && !data.pictures && data.retry_after_seconds
        ? data.retry_after_seconds * 1000
        : false;
    },
  });
  const invalid = preview.data?.status === "invalid";
  const source = useRef<HTMLDetailsElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  // Opened where there is no picture to read, and closed by the student alone: closing it once the source
  // is drawn would take the focus from under them.
  useEffect(() => {
    if (invalid && source.current) source.current.open = true;
  }, [invalid]);
  const pictures = preview.data?.status === "valid" ? preview.data.pictures : null;
  const name = t(format === "chart" ? "writer.diagram.chart" : "writer.diagram.mermaid");
  return (
    // What is copied of it is read from `data-spec` (`copying.ts`).
    <figure contentEditable={false} className="eulen-writer-diagram-figure" data-spec={spec}>
      {pictures ? (
        <div className="eulen-answer-diagram-plate">
          {(["light", "dark"] as const).map((scheme) => (
            <img
              key={scheme}
              className="eulen-answer-diagram-picture"
              data-scheme={scheme}
              src={pictures[scheme]}
              width={pictures.width}
              height={pictures.height}
              alt={name}
              decoding="async"
            />
          ))}
        </div>
      ) : invalid ? (
        <figcaption className="eulen-writer-muted">{t("writer.diagram.notDrawn")}</figcaption>
      ) : null}
      <details
        className="eulen-writer-diagram-source"
        ref={source}
        // The mark of an editor within a document's: the document's leaves what is done in it alone.
        // Without it, a click in the source put the caret back in the document, and Backspace there
        // deleted the diagram.
        data-slate-editor
      >
        <summary>{t("writer.diagram.source")}</summary>
        <label htmlFor={sourceId} className="eulen-visually-hidden">
          {t("writer.diagram.source")}
        </label>
        <textarea
          ref={field}
          id={sourceId}
          dir="ltr"
          className="eulen-writer-diagram-code"
          value={draft}
          readOnly={readOnly}
          spellCheck={false}
          rows={Math.min(16, Math.max(3, draft.split("\n").length))}
          onChange={(event) => setDraft(event.target.value)}
        />
        {readOnly ? null : (
          <Button
            variant="outline"
            size="sm"
            className="eulen-writer-diagram-update"
            disabled={draft === spec}
            onClick={() => {
              if (draft === spec) return;
              onUpdate(draft);
              // This button is now disabled, and cannot hold it.
              field.current?.focus();
            }}
          >
            {t("writer.diagram.update")}
          </Button>
        )}
      </details>
    </figure>
  );
}
