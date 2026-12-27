import { useId, useRef } from "react";
import { EulenCharacter } from "../../../../src/components/eulen-character";
import { Action } from "../action/Action";
import { ClosingLines } from "./ClosingLines";
import type { ClosingWords } from "./words";
import "./home.css";

/** The closing invitation every page of the site ends with (Home and the privacy and legal pages apart). */
export function Closing({
  words,
  links,
}: {
  words: ClosingWords;
  links: { signUp: string; signIn: string };
}) {
  const heading = useId();
  const root = useRef<HTMLElement>(null);
  return (
    <section ref={root} className="home-closing" aria-labelledby={heading}>
      <ClosingLines root={root} />
      <EulenCharacter state="idle" className="home-closing-eulen" />
      <h2 id={heading} className="home-closing-heading">
        {words.heading}
      </h2>
      <p className="home-lead">{words.text}</p>
      <div className="home-actions">
        <Action variant="accent" href={links.signUp} data-line-to="arrow">
          {words.primary}
        </Action>
        <Action variant="outline" href={links.signIn} data-line-to="star">
          {words.secondary}
        </Action>
      </div>
    </section>
  );
}
