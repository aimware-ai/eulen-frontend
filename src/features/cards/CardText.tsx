import { Answer } from "../answer";

/**
 * A card's prompt, answer or choice, through the Answer renderer (F14): Markdown, math and code render as
 * they do in answers, sanitized, each block in its own direction (CLAUDE.md §5); code and formulas stay
 * left to right. Generated cards are model output and so untrusted (CLAUDE.md §7.4): never raw HTML.
 */
export function CardText({ text, className }: { text: string; className?: string }) {
  return (
    <div className={className === undefined ? "eulen-cards-text" : `eulen-cards-text ${className}`}>
      <Answer content={text} />
    </div>
  );
}
