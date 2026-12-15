import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useIntl } from "react-intl";
import { useApiClient } from "../../lib/api";
import type { InlineDiagram } from "../conversation";
import { fetchDiagramCapabilities, previewDiagram } from "./api";
import { CodeBlock } from "./CodeBlock";
import { diagramBlocks, diagramFormat, diagramOrdinal } from "./diagrams";

/** What an answer says about its diagram blocks: its whole text, and the backend's judgment of each. */
export interface AnswerDiagrams {
  content: string;
  entries: readonly InlineDiagram[];
}

const CAPABILITIES_KEY = ["answer", "diagram-capabilities"] as const;

interface DiagramBlockProps {
  code: string;
  language: string;
  incomplete: boolean;
  diagrams: AnswerDiagrams;
}

/**
 * A fenced block that may be a diagram. The server draws every diagram in an answer, as two pictures,
 * one for each color scheme (FRONTEND_TECH_STACK.md §3.6, D19); the client shows one only where the
 * answer's own judgment of the block (`MessageResponse.diagrams`) says it is valid and complete, and
 * shows the block as code until its pictures arrive, and wherever none can be drawn.
 */
export function DiagramBlock({ code, language, incomplete, diagrams }: DiagramBlockProps) {
  const client = useApiClient();
  const capabilities = useQuery({
    queryKey: CAPABILITIES_KEY,
    queryFn: ({ signal }) => fetchDiagramCapabilities(client, signal),
    // The same for every account, for as long as the page is open (`read_diagram_capabilities`).
    staleTime: Number.POSITIVE_INFINITY,
  });
  const fenceLanguages = capabilities.data?.fence_languages;
  const format = fenceLanguages === undefined ? null : diagramFormat(language, fenceLanguages);
  const blocks = useMemo(
    () =>
      fenceLanguages === undefined || format === null
        ? []
        : diagramBlocks(diagrams.content, fenceLanguages),
    [diagrams.content, fenceLanguages, format],
  );
  const ordinal = format === null ? null : diagramOrdinal(blocks, format, code);
  const entry =
    ordinal === null ? undefined : diagrams.entries.find((each) => each.ordinal === ordinal);
  const drawable = format !== null && entry?.status === "valid" && !incomplete;

  const preview = useQuery({
    queryKey: ["answer", "diagram", format, code],
    queryFn: ({ signal }) => previewDiagram(client, format ?? "", code, signal),
    enabled: drawable,
    staleTime: Number.POSITIVE_INFINITY,
    // A diagram that could not be drawn just now is asked for again when the server says it may be.
    refetchInterval: (query) => {
      const data = query.state.data;
      return data?.status === "valid" && !data.pictures && data.retry_after_seconds
        ? data.retry_after_seconds * 1000
        : false;
    },
  });

  const pictures = drawable ? preview.data?.pictures : undefined;
  if (!pictures || format === null) {
    return <CodeBlock code={code} language={language} incomplete={incomplete} />;
  }
  return <Diagram format={format} code={code} language={language} pictures={pictures} />;
}

function Diagram({
  format,
  code,
  language,
  pictures,
}: {
  format: string;
  code: string;
  language: string;
  pictures: { width: number; height: number; light: string; dark: string };
}) {
  const intl = useIntl();
  const alt = intl.formatMessage({
    id: format === "chart" ? "answer.diagram.chart" : "answer.diagram.diagram",
  });
  return (
    <figure className="eulen-answer-diagram">
      {/* In forced colors a picture is not repainted, so it keeps a plate of its own ground. */}
      <div className="eulen-answer-diagram-plate">
        {(["light", "dark"] as const).map((scheme) => (
          <img
            key={scheme}
            className="eulen-answer-diagram-picture"
            data-scheme={scheme}
            src={pictures[scheme]}
            width={pictures.width}
            height={pictures.height}
            alt={alt}
            decoding="async"
          />
        ))}
      </div>
      <details className="eulen-answer-diagram-text">
        <summary>{intl.formatMessage({ id: "answer.diagram.text" })}</summary>
        <CodeBlock code={code} language={language} incomplete={false} />
      </details>
    </figure>
  );
}
