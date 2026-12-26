import type { ReactNode } from "react";
import { TextLink } from "./TextLink";

/** What `<terms>` and `<privacy>` in a message become: links to the texts. */
export const TEXT_LINKS = {
  terms: (words: ReactNode) => <TextLink to="terms">{words}</TextLink>,
  privacy: (words: ReactNode) => <TextLink to="privacy">{words}</TextLink>,
};
