import { useEffect, useEffectEvent, useState } from "react";

/** How long typing rests before the words go into the address. */
const REST_MS = 300;

/**
 * The words in a search field that keeps its search in the page's address, `q`. Once typing rests,
 * `send` is given the words, trimmed, to put there. When the address changes some other way (Back, a
 * link, Clear) the field follows it; the words it sent itself arriving leave it as typed, so neither a
 * trailing space nor a key typed meanwhile is lost.
 */
export function useAddressSearch(
  q: string,
  send: (words: string) => void,
): [typed: string, setTyped: (words: string) => void] {
  const [typed, setTyped] = useState(q);
  /** The words sent and not yet in the address. */
  const [sent, setSent] = useState<string | null>(null);
  const onRest = useEffectEvent((words: string) => {
    setSent(words);
    send(words);
  });
  useEffect(() => {
    const words = typed.trim();
    if (words === q) return undefined;
    const timer = setTimeout(() => onRest(words), REST_MS);
    return () => clearTimeout(timer);
  }, [typed, q]);

  const [followed, setFollowed] = useState(q);
  if (followed !== q) {
    setFollowed(q);
    setSent(null);
    if (q !== sent && q !== typed.trim()) setTyped(q);
  }
  return [typed, setTyped];
}
