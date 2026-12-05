import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { IconButton } from "../../components/button";
import { logger } from "../../lib/log/log";
import { cue } from "../../lib/sound/sound";
import type { Highlighted } from "./highlight";

const log = logger("answer");

/** Between two highlighted lines: the code's own line break, kept so a copied selection keeps it. */
const LINE_BREAK = "\n";

interface CodeBlockProps {
  code: string;
  /** The fence's language as the answer wrote it, or empty. */
  language: string;
  /** Still arriving: the block's closing fence has not come yet. */
  incomplete: boolean;
}

/**
 * One fenced block of code in an answer: left to right in either language (04-type.md §2.3), in the
 * code face, highlighted once the highlighter has loaded and shown as plain text until then, with its
 * language and a control that copies it.
 */
export function CodeBlock({ code, language, incomplete }: CodeBlockProps) {
  const intl = useIntl();
  const key = `${language}\n${code}`;
  const [highlighted, setHighlighted] = useState<{ key: string; lines: Highlighted } | null>(null);
  // A copy is acknowledged until the code changes.
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copied = copiedKey === key;
  const codeRef = useRef<HTMLElement>(null);

  useEffect(() => {
    let current = true;
    const show = (lines: Highlighted) => {
      if (current) setHighlighted({ key, lines });
    };
    import("./highlight")
      .then(({ highlight }) => {
        const now = highlight(code, language, incomplete, show);
        if (now !== null) show(now);
      })
      .catch((error: unknown) => {
        // The code stays readable as plain text; only its highlighting is missing.
        log.warn("The code highlighter could not load: {error}", { error });
      });
    return () => {
      current = false;
    };
  }, [key, code, language, incomplete]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedKey(key);
      cue("success", { emphasis: "subtle" });
    } catch {
      // Some browsers refuse clipboard access; select the code so it can be copied by hand.
      const element = codeRef.current;
      const selection = window.getSelection();
      if (element && selection) selection.selectAllChildren(element);
    }
  }

  const label = intl.formatMessage({ id: copied ? "answer.code.copied" : "answer.code.copy" });
  const lines = highlighted?.key === key ? highlighted.lines : null;

  return (
    <div className="eulen-answer-code" dir="ltr">
      <div className="eulen-answer-code-bar">
        {language ? (
          <span className="eulen-answer-code-language" translate="no">
            {language}
          </span>
        ) : null}
        <IconButton
          label={label}
          variant="ghost"
          size="sm"
          className="eulen-answer-code-copy"
          onClick={() => void copy()}
        >
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        </IconButton>
        <output className="eulen-visually-hidden">{copied ? label : null}</output>
      </div>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrolling region must be reachable by keyboard (WCAG 2.1.1). */}
      <pre className="eulen-answer-code-body" tabIndex={0}>
        <code ref={codeRef} translate="no">
          {lines === null
            ? code
            : lines.map((line, index) => (
                // A line's place is its identity: lines are never reordered, only appended.
                // oxlint-disable-next-line react/no-array-index-key
                <span key={index} className="eulen-answer-code-line">
                  {line.map((token, at) => (
                    // oxlint-disable-next-line react/no-array-index-key
                    <span
                      key={at}
                      style={token.color === undefined ? undefined : { color: token.color }}
                      data-strong={token.strong ? "" : undefined}
                    >
                      {token.content}
                    </span>
                  ))}
                  {index < lines.length - 1 ? LINE_BREAK : null}
                </span>
              ))}
        </code>
      </pre>
    </div>
  );
}
