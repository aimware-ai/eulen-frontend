import type { useRender } from "@base-ui/react/use-render";
import { NotebookText } from "lucide-react";
import { useIntl } from "react-intl";
import { LinkButton } from "../button";
import { Disclosure } from "../disclosure";

export interface MemoryReference {
  id: string;
  /** The fact as the student's memory holds it now: their words or Eulen's, any language. */
  content: string;
}

export interface MemoryReferencesProps {
  /** The facts the answer drew on, as the backend names them (never fewer than one). */
  facts: readonly MemoryReference[];
  /** Where the student manages what Eulen remembers (Settings, its Memory section). */
  manageHref: string;
  /** The router's anchor, so the link navigates in place. */
  renderLink?: useRender.RenderProp | undefined;
}

/**
 * The memory an answer drew on (components/Message.md §Memory; blueprint §6.6, "referenced inline where
 * relevant"): a quiet disclosure under the answer, "Used 2 memories", closed by default; opened, each
 * fact in its own direction, and a link to manage them. Only what the backend names is shown: the facts
 * that were in the answer's context and that its question touched, as they read now.
 */
export function MemoryReferences({ facts, manageHref, renderLink }: MemoryReferencesProps) {
  const intl = useIntl();
  if (facts.length === 0) return null;
  return (
    <Disclosure
      className="eulen-message-memory"
      icon={<NotebookText strokeWidth={2} />}
      label={intl.formatMessage({ id: "message.memory.used" }, { count: facts.length })}
    >
      <div className="eulen-message-memory-panel">
        <ul className="eulen-message-memory-list">
          {facts.map((fact) => (
            <li key={fact.id} dir="auto">
              {fact.content}
            </li>
          ))}
        </ul>
        <LinkButton
          href={manageHref}
          {...(renderLink === undefined ? {} : { render: renderLink })}
          size="sm"
          variant="secondary"
        >
          {intl.formatMessage({ id: "message.memory.manage" })}
        </LinkButton>
      </div>
    </Disclosure>
  );
}
