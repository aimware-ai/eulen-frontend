import type { ReactNode } from "react";
import { Spinner } from "../../components/spinner/Spinner";
import "./auth.css";

/**
 * One sign-in step's surface: its title, as the page's one heading, and its content. The page frame
 * (`PublicFrame`) gives it the mark and the language switch.
 */
export function AuthPanel({
  title,
  lead,
  children,
}: {
  title: string;
  lead?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="eulen-auth-panel" aria-labelledby="eulen-auth-title">
      <h1 className="eulen-auth-title" id="eulen-auth-title">
        {title}
      </h1>
      {lead === undefined ? null : <div className="eulen-auth-lead">{lead}</div>}
      {children}
    </section>
  );
}

/** A form-level outcome: a refusal (announced at once) or a confirmation (announced politely). */
export function AuthNotice({
  tone,
  children,
}: {
  tone: "failure" | "success";
  children: ReactNode;
}) {
  return tone === "failure" ? (
    <div className="eulen-auth-notice" data-tone={tone} role="alert">
      {children}
    </div>
  ) : (
    <output className="eulen-auth-notice" data-tone={tone}>
      {children}
    </output>
  );
}

/** A step under way with nothing to do but wait, such as finishing a link: said in words, with a spinner. */
export function AuthWaiting({ label }: { label: string }) {
  return (
    <section className="eulen-auth-panel" aria-busy="true">
      <output className="eulen-auth-waiting">
        <Spinner />
        <span>{label}</span>
      </output>
    </section>
  );
}
