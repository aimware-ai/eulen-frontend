/** The words of the parts several pages share, given by the page that draws them. */

export interface QuestionsWords {
  heading: string;
  items: readonly { question: string; answer: string }[];
}

export interface ClosingWords {
  heading: string;
  text: string;
  primary: string;
  secondary: string;
}
