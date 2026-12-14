import { useState } from "react";
import { TimePicker } from "../components/time-picker";
import { LOCALES, type Locale } from "../lib/i18n/locales";
import { PreviewI18nProvider } from "./PreviewI18n";
import { Row, Section, Specimen, useT } from "./Specimen";

/*
 * Demo values for the playground only: this file is compiled out of production builds (vite.config.ts).
 */

/** A time chosen, and what a form would receive. */
function Choosing() {
  const t = useT();
  const [time, setTime] = useState("09:00");
  return (
    <div className="pg-form">
      <TimePicker
        label={t("demo.timePicker.label")}
        description={t("demo.timePicker.description")}
        value={time}
        onValueChange={setTime}
      />
      <p className="pg-hint" dir="ltr">
        {time}
      </p>
    </div>
  );
}

/** One language's column: its own words, digits and direction. */
function Languages() {
  return (
    <div className="pg-locales">
      {(["en", "ar"] as const satisfies readonly Locale[]).map((locale) => (
        <div key={locale} lang={locale} dir={LOCALES[locale].dir} className="pg-locale">
          <PreviewI18nProvider locale={locale}>
            <LanguageColumn />
          </PreviewI18nProvider>
        </div>
      ))}
    </div>
  );
}

/** On a time between the five-minute steps, as a task saved at 7:07 is: its minute kept among them. */
function LanguageColumn() {
  const t = useT();
  return (
    <div className="pg-form">
      <TimePicker label={t("demo.timePicker.label")} defaultValue="07:07" />
    </div>
  );
}

export function TimePickerSection() {
  const t = useT();
  return (
    <Section id="time-picker" title="section.timePicker.title" lead="section.timePicker.lead">
      <Specimen title="timePicker.default" caption="timePicker.default.caption" layout="start">
        <Choosing />
      </Specimen>
      <Specimen title="timePicker.languages" caption="timePicker.languages.caption" layout="start">
        <Languages />
      </Specimen>
      <Specimen title="timePicker.states" layout="stack">
        <Row label={t("timePicker.state.placeholder")}>
          <TimePicker label={t("demo.timePicker.label")} />
        </Row>
        <Row label={t("timePicker.state.invalid")}>
          <TimePicker label={t("demo.timePicker.label")} error={t("demo.timePicker.error")} />
        </Row>
        <Row label={t("timePicker.state.readOnly")}>
          <TimePicker label={t("demo.timePicker.label")} defaultValue="18:30" readOnly />
        </Row>
        <Row label={t("timePicker.state.disabled")}>
          <TimePicker label={t("demo.timePicker.label")} defaultValue="18:30" disabled />
        </Row>
      </Specimen>
    </Section>
  );
}
