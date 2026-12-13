import { RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { formatFileSize } from "../components/attachment/file";
import { Button } from "../components/button";
import { ProgressBar, type ProgressBarStatus } from "../components/progress-bar";
import { Row, Section, Specimen, useT } from "./Specimen";
import { useLater } from "./timers";

/*
 * Demo values for the playground only: this file is compiled out of production builds (vite.config.ts).
 */

/** A file of 7.4 MB, and how much of it each report from the browser says has gone. */
const FILE_BYTES = 7_400_000;
const REPORTS = [0.06, 0.18, 0.31, 0.44, 0.58, 0.71, 0.83, 0.94, 0.996, 1] as const;
/** How long the size takes to be known, and the time between two reports. */
const UNKNOWN_MS = 900;
const REPORT_MS = 320;
/** The failing upload stops after this many reports (at 58%). */
const FAILS_AFTER = 5;

/**
 * The bytes sent, floored to the one decimal the size is written with, so the words never round the
 * done figure up: 7,370,400 bytes is "7.3 MB", not "7.4 MB" of 7.4 MB before it is all sent.
 */
function flooredForWords(bytes: number): number {
  const step = bytes >= 1_000_000 ? 100_000 : 100;
  return Math.floor(bytes / step) * step;
}

interface Run {
  status: ProgressBarStatus;
  value: number | null;
}

/**
 * An upload run by timers, so every state can be watched: the size not yet known, the share as it
 * arrives, then done, or stopped by a lost connection. Cancel leaves it; a failure offers Try again.
 */
function SimulatedUpload({ fails }: { fails: boolean }) {
  const t = useT();
  const intl = useIntl();
  const later = useLater();
  const run = useRef(0);
  const [state, setState] = useState<Run | null>(null);
  // The start button and the bar replace each other only when one of them is pressed (Upload, Cancel,
  // Start over): focus moves to what replaced the pressed control rather than falling to the page.
  const slot = useRef<HTMLDivElement>(null);
  const idle = state === null;
  const wasIdle = useRef(idle);
  useEffect(() => {
    if (wasIdle.current === idle) return;
    wasIdle.current = idle;
    slot.current?.querySelector("button")?.focus();
  }, [idle]);

  const start = () => {
    run.current += 1;
    const id = run.current;
    setState({ status: "working", value: null });
    const steps = fails ? REPORTS.slice(0, FAILS_AFTER) : REPORTS;
    steps.forEach((share, index) => {
      later(
        () => {
          if (run.current === id) setState({ status: "working", value: share * FILE_BYTES });
        },
        UNKNOWN_MS + index * REPORT_MS,
      );
    });
    later(
      () => {
        if (run.current !== id) return;
        setState((current) => ({
          status: fails ? "failure" : "success",
          value: current?.value ?? null,
        }));
      },
      UNKNOWN_MS + steps.length * REPORT_MS,
    );
  };

  const cancel = () => {
    run.current += 1;
    setState(null);
  };

  if (state === null) {
    return (
      <div className="pg-progress-slot" ref={slot}>
        <Button variant="outline" onClick={start}>
          {t(fails ? "demo.progress.startFailing" : "demo.progress.start")}
        </Button>
      </div>
    );
  }

  const label =
    state.status === "success"
      ? t("demo.progress.uploaded")
      : state.status === "failure"
        ? t("demo.progress.failed")
        : t("demo.progress.uploading");
  const sent = state.value ?? 0;
  return (
    <div className="pg-progress-demo" ref={slot}>
      <ProgressBar
        label={label}
        value={state.value}
        max={FILE_BYTES}
        status={state.status}
        valueText={
          state.value === null
            ? undefined
            : intl.formatMessage(
                { id: "demo.progress.ofSize" },
                {
                  sent: formatFileSize(flooredForWords(sent), intl),
                  size: formatFileSize(FILE_BYTES, intl),
                },
              )
        }
        detail={state.status === "failure" ? t("demo.progress.failed.detail") : undefined}
        action={
          state.status === "working" ? (
            <Button variant="ghost" size="xs" onClick={cancel}>
              {t("demo.progress.cancel")}
            </Button>
          ) : state.status === "failure" ? (
            <Button
              variant="outline"
              size="xs"
              leadingIcon={<RotateCcw strokeWidth={2} />}
              onClick={start}
            >
              {t("demo.progress.retry")}
            </Button>
          ) : (
            <Button variant="ghost" size="xs" onClick={cancel}>
              {t("demo.progress.again")}
            </Button>
          )
        }
      />
    </div>
  );
}

/** Progress Bar (docs/design/components/ProgressBar.md): one piece of work, exactly as far as it got. */
export function ProgressBarSection() {
  const t = useT();
  return (
    <Section id="progress-bar" title="section.progressBar.title" lead="section.progressBar.lead">
      <Specimen title="progress.live" caption="progress.live.caption" layout="stack">
        <Row label={t("progress.live.succeeds")}>
          <SimulatedUpload fails={false} />
        </Row>
        <Row label={t("progress.live.fails")}>
          <SimulatedUpload fails />
        </Row>
      </Specimen>

      <Specimen title="progress.states" caption="progress.states.caption" layout="stack">
        <div className="pg-progress-demo">
          <ProgressBar label={t("demo.progress.getting")} value={null} />
        </div>
        <div className="pg-progress-demo">
          <ProgressBar label={t("demo.progress.getting")} value={0.42} />
        </div>
        <div className="pg-progress-demo">
          <ProgressBar label={t("demo.progress.exported")} value={1} status="success" />
        </div>
        <div className="pg-progress-demo">
          <ProgressBar
            label={t("demo.progress.failed")}
            value={0.58}
            status="failure"
            detail={t("demo.progress.failed.detail")}
          />
        </div>
      </Specimen>
    </Section>
  );
}
