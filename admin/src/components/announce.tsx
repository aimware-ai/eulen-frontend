import { createContext, type ReactNode, use, useCallback, useState } from "react";
import "../../../src/styles/visually-hidden.css";

const AnnounceContext = createContext<(words: string) => void>(() => undefined);

/**
 * Says what an act did to those who cannot see the page change: one polite live region for the whole
 * admin, so it outlives the page or the form the act was made on.
 */
export function AnnounceProvider({ children }: { children: ReactNode }) {
  const [said, setSaid] = useState({ words: "", turn: 0 });
  const announce = useCallback((words: string) => {
    setSaid(({ turn }) => ({ words, turn: turn + 1 }));
  }, []);
  return (
    <AnnounceContext value={announce}>
      {children}
      <output className="eulen-visually-hidden">
        {/* A new element each time, so the same words said again are read again. */}
        <span key={said.turn}>{said.words}</span>
      </output>
    </AnnounceContext>
  );
}

export function useAnnounce(): (words: string) => void {
  return use(AnnounceContext);
}
