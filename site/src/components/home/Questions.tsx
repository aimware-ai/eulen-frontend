import { Collapsible } from "@base-ui/react/collapsible";
import { ChevronDown } from "lucide-react";
import { useId } from "react";
import { ItemHighlight } from "../../../../src/components/highlight/ItemHighlight";
import "../../../../src/components/highlight/highlight.css";
import type { QuestionsWords } from "./words";

/**
 * Questions before you start (docs/design/43-site-interaction.md §3): each question shows and hides
 * its answer in place, as the app's Disclosure does (components/Disclosure.md): the chevron turns on
 * `motion.chevron` and the answer opens to its height on `motion.resize`. One highlight slides beneath
 * the questions as the pointer or the keyboard moves among them (09-motion.md §4.10). Closed answers
 * stay in the page, hidden until found, so the browser's find reaches them and opens their question.
 * Silent, as every control on the site is.
 */
export function Questions({ words }: { words: QuestionsWords }) {
  const heading = useId();
  return (
    <section className="home-questions" aria-labelledby={heading}>
      <h2 id={heading} className="home-heading">
        {words.heading}
      </h2>
      <div className="home-question-list">
        <ItemHighlight items=".home-question-trigger" className="home-question-highlight" />
        {words.items.map((item) => (
          <Collapsible.Root key={item.question} className="home-question">
            <h3 className="home-question-heading">
              <Collapsible.Trigger className="home-question-trigger">
                <span className="home-question-text">{item.question}</span>
                <ChevronDown
                  className="home-question-chevron"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </Collapsible.Trigger>
            </h3>
            <Collapsible.Panel className="home-question-panel" hiddenUntilFound>
              <p className="home-question-answer">{item.answer}</p>
            </Collapsible.Panel>
          </Collapsible.Root>
        ))}
      </div>
    </section>
  );
}
