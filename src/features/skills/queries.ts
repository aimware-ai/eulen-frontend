import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useIntl } from "react-intl";
import { useApiClient } from "../../lib/api";
import { fetchSkills, matchSkills, type SkillLibrary } from "./api";

/** How long typing must pause before the draft is matched against the skills (doc 19 §9.3). */
export const MATCH_PAUSE_MS = 600;

/** The library, in the interface's language: the key carries it, so a language change reads it again. */
export function useSkillLibrary() {
  const client = useApiClient();
  const { locale } = useIntl();
  return useQuery({
    queryKey: ["skills", locale],
    queryFn: ({ signal }) => fetchSkills(client, signal),
    staleTime: Number.POSITIVE_INFINITY,
  });
}

/** Each skill's name by its id, for the skills a message carries (`MessageResponse.skills`). */
export function skillNames(library: SkillLibrary | undefined): ReadonlyMap<string, string> {
  return new Map(
    (library?.categories ?? []).flatMap((category) =>
      category.skills.map((skill) => [skill.id, skill.name] as const),
    ),
  );
}

/**
 * The skills the draft names, once typing pauses on it; empty while the draft is empty. A failed match
 * offers nothing: it is a suggestion, and the student can still choose from the menu.
 */
export function useSkillMatch(text: string): readonly string[] {
  const client = useApiClient();
  const [matched, setMatched] = useState<{ text: string; skills: readonly string[] }>({
    text: "",
    skills: [],
  });
  const trimmed = text.trim();
  useEffect(() => {
    if (trimmed === "") return undefined;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      matchSkills(client, trimmed, controller.signal).then(
        (skills) => setMatched({ text: trimmed, skills }),
        () => setMatched({ text: trimmed, skills: [] }),
      );
    }, MATCH_PAUSE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [client, trimmed]);
  // Only what was matched for the words as they are now: none while typing has not paused.
  return matched.text === trimmed ? matched.skills : [];
}
