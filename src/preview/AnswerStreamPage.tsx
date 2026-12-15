import { PreviewI18nProvider } from "./PreviewI18n";
import { RecordedAnswer } from "./AnswerSection";
import { useT } from "./Specimen";
import "../styles/fonts.css";
import "../styles/tokens.css";
import "./playground.css";

/*
 * Demo page for the playground only: compiled out of production builds (vite.config.ts).
 */

function Page() {
  const t = useT();
  return (
    <main className="pg-answer-page">
      <h1>{t("answer.recorded")}</h1>
      <RecordedAnswer />
    </main>
  );
}

/**
 * The recorded answer alone, as a chat column will hold one: a field and the answer streaming beside
 * it, with nothing else on the page. The interaction budget for typing while an answer streams
 * (FRONTEND_TECH_STACK.md §8.1 C) is measured here, apart from the playground, whose many sections
 * and their own animations would be measured with it.
 */
export function AnswerStreamPage() {
  return (
    <PreviewI18nProvider locale="en">
      <Page />
    </PreviewI18nProvider>
  );
}
