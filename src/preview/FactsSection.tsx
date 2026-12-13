import { Plus } from "lucide-react";
import { useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../components/button";
import { Facts } from "../components/facts";
import { Section, Specimen, useT } from "./Specimen";

/*
 * Demo values for the playground only: this file is compiled out of production builds (vite.config.ts).
 */

/** A task's facts, as its page shows them: words, a date, an address and a time zone. */
function TaskFacts() {
  const t = useT();
  const intl = useIntl();
  const created = intl.formatDate(Date.UTC(2026, 11, 2, 9, 0), {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  });
  return (
    <Facts
      facts={[
        { id: "schedule", label: t("demo.facts.schedule"), value: t("demo.facts.schedule.value") },
        {
          id: "page",
          label: t("demo.facts.page"),
          dir: "ltr",
          value: "https://example.edu/reading-list",
        },
        { id: "zone", label: t("demo.facts.zone"), dir: "ltr", value: "Asia/Riyadh" },
        { id: "created", label: t("demo.facts.created"), value: created },
      ]}
    />
  );
}

/** Two figures that grow as activity is added: only the changed digits roll. */
function Figures() {
  const t = useT();
  const [actions, setActions] = useState(1186);
  const [credits, setCredits] = useState(412.5);
  return (
    <div className="pg-form">
      <Facts
        layout="figures"
        facts={[
          { id: "actions", label: t("demo.facts.actions"), value: actions },
          {
            id: "credits",
            label: t("demo.facts.credits"),
            value: credits,
            format: { maximumFractionDigits: 1 },
          },
        ]}
      />
      <Button
        variant="outline"
        size="sm"
        leadingIcon={<Plus strokeWidth={2} />}
        onClick={() => {
          setActions((value) => value + 17);
          setCredits((value) => value + 6.5);
        }}
      >
        {t("demo.facts.add")}
      </Button>
    </div>
  );
}

export function FactsSection() {
  return (
    <Section id="facts" title="section.facts.title" lead="section.facts.lead">
      <Specimen title="facts.rows" caption="facts.rows.caption" layout="start">
        <TaskFacts />
      </Specimen>
      <Specimen title="facts.narrow" caption="facts.narrow.caption" layout="start">
        <div className="pg-narrow">
          <TaskFacts />
        </div>
      </Specimen>
      <Specimen title="facts.figures" caption="facts.figures.caption" layout="start">
        <Figures />
      </Specimen>
    </Section>
  );
}
