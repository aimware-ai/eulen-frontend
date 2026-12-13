import { History, MessageSquareText, Undo2, UserPen } from "lucide-react";
import { useState } from "react";
import { useIntl } from "react-intl";
import { Timeline, type TimelinePoint } from "../components/timeline";
import { Section, Specimen, useT } from "./Specimen";

/*
 * Demo values for the playground only: this file is compiled out of production builds (vite.config.ts).
 */

/** A document's versions, newest first, as the Writer's history lists them. */
function Versions() {
  const t = useT();
  const intl = useIntl();
  const points: TimelinePoint[] = [
    {
      id: "restore",
      icon: Undo2,
      title: t("demo.timeline.restored"),
      at: "2026-12-13T09:41:00Z",
      note: t("demo.timeline.current"),
    },
    {
      id: "eulen",
      icon: MessageSquareText,
      title: t("demo.timeline.eulen"),
      at: "2026-12-12T18:05:00Z",
      detail: t("demo.timeline.asked"),
    },
    { id: "mine", icon: UserPen, title: t("demo.timeline.mine"), at: "2026-12-12T17:20:00Z" },
    {
      id: "created",
      icon: History,
      title: t("demo.timeline.created"),
      at: "2026-12-01T08:00:00Z",
    },
  ];
  const [selected, setSelected] = useState("restore");
  const chosen = points.find((point) => point.id === selected);
  return (
    <div className="pg-timeline">
      <Timeline
        label={t("demo.timeline.label")}
        points={points}
        selected={selected}
        onSelect={setSelected}
        timeZone="UTC"
      />
      <p className="pg-hint" aria-live="polite">
        {intl.formatMessage({ id: "demo.timeline.showing" }, { title: chosen?.title ?? "" })}
      </p>
    </div>
  );
}

export function TimelineSection() {
  return (
    <Section id="timeline" title="section.timeline.title" lead="section.timeline.lead">
      <Specimen title="timeline.versions" caption="timeline.versions.caption" layout="start">
        <Versions />
      </Specimen>
    </Section>
  );
}
