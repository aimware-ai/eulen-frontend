import { Check, Copy } from "lucide-react";
import { useRef, useState } from "react";
import { useIntl } from "react-intl";
import { cue } from "../../lib/sound/sound";
import "./reference-id.css";

interface ReferenceIdProps {
  id: string;
}

/**
 * A failure's reference: the response's `X-Correlation-ID`, small, in a secondary position, copyable
 * (D9). It keeps its own digits and direction, because it is an identifier, not interface text.
 */
export function ReferenceId({ id }: ReferenceIdProps) {
  const intl = useIntl();
  const valueRef = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(id);
      setCopied(true);
      cue("success", { emphasis: "subtle" });
    } catch {
      // Some browsers refuse clipboard access; select the value so it can be copied by hand.
      const value = valueRef.current;
      const selection = window.getSelection();
      if (value && selection) selection.selectAllChildren(value);
    }
  }

  const label = intl.formatMessage({
    id: copied ? "toast.reference.copied" : "toast.reference.copy",
  });

  return (
    <div className="eulen-reference" data-base-ui-swipe-ignore="">
      <span>{intl.formatMessage({ id: "toast.reference" })}</span>
      <bdi className="eulen-reference-value" dir="ltr" ref={valueRef}>
        {id}
      </bdi>
      <button
        type="button"
        className="eulen-reference-copy"
        aria-label={label}
        title={label}
        onClick={() => void copy()}
      >
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      </button>
      <output className="eulen-visually-hidden">{copied ? label : null}</output>
    </div>
  );
}
