import { useEffect, useRef, useState } from "react";
import { logger } from "../../lib/log/log";
import { FORMULA_OPTIONS } from "./typeset";
import "./formula.css";

const log = logger("answer");

/** KaTeX and its faces, loaded the first time a formula is shown outside an answer. */
function loadTypesetter() {
  return Promise.all([import("katex"), import("katex/dist/katex.min.css")]).then(
    ([katex]) => katex.default,
  );
}

/**
 * A formula on its own, typeset (32-writer.md §4.9), or its TeX in the code face: while KaTeX loads, and where it
 * cannot read what is written, which is the student's own text and not a failure. KaTeX builds its
 * elements itself, with no HTML sink, inside a span React leaves alone.
 */
export function Formula({ tex, display = false }: { tex: string; display?: boolean }) {
  const drawing = useRef<HTMLSpanElement>(null);
  const [drawn, setDrawn] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    if (tex.trim() === "") return undefined;
    loadTypesetter().then(
      (katex) => {
        if (!current || drawing.current === null) return;
        try {
          katex.render(tex, drawing.current, {
            ...FORMULA_OPTIONS,
            displayMode: display,
            throwOnError: true,
          });
          setDrawn(tex);
        } catch {
          drawing.current.replaceChildren();
          setDrawn(null);
        }
      },
      (error: unknown) => log.warn("The formula typesetter could not load: {error}", { error }),
    );
    return () => {
      current = false;
    };
  }, [tex, display]);
  const shown = drawn === tex;
  return (
    <span className="eulen-formula" data-display={display ? "" : undefined}>
      <span ref={drawing} hidden={!shown} />
      {shown ? null : (
        <code dir="ltr" translate="no">
          {tex}
        </code>
      )}
    </span>
  );
}
