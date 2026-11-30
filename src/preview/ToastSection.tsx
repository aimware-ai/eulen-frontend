import { Button } from "../components/button";
import { toast } from "../components/toast/toast";
import { Section, Specimen, useT } from "./Specimen";
import { SIMULATED_WORK_MS, wait } from "./timers";

/** The repeated failure shares one id, so showing it again updates the same toast (D9). */
const FAILED_EXPORT_TOAST_ID = "preview-failed-export";

export function ToastSection() {
  const t = useT();

  // An export sounds when it starts, finishes or fails (15-sound.md §4).
  async function exportSummary() {
    const id = toast.pending(t("demo.export.pending"));
    await wait(SIMULATED_WORK_MS);
    toast.update(id, {
      status: "success",
      title: t("demo.export.success"),
      description: t("demo.export.successDescription"),
    });
  }

  async function exportThatFails() {
    toast.pending({ id: FAILED_EXPORT_TOAST_ID, title: t("demo.export.pending") });
    await wait(SIMULATED_WORK_MS);
    toast.update(FAILED_EXPORT_TOAST_ID, {
      status: "failure",
      title: t("demo.export.failure"),
      description: t("demo.export.failureDescription"),
      referenceId: crypto.randomUUID(),
      action: { label: t("demo.export.retry"), onAction: () => void retryExport() },
    });
  }

  async function retryExport() {
    toast.update(FAILED_EXPORT_TOAST_ID, { status: "pending", title: t("demo.export.pending") });
    await wait(SIMULATED_WORK_MS);
    toast.update(FAILED_EXPORT_TOAST_ID, {
      status: "success",
      title: t("demo.export.success"),
      description: t("demo.export.successDescription"),
    });
  }

  // The Save notes button already sounded its press, so this toast repeats nothing (15-sound.md §4).
  function saveNotes() {
    void toast.promise(wait(SIMULATED_WORK_MS), {
      pending: { title: t("demo.notes.pending"), sound: "silent" },
      success: () => ({ title: t("demo.notes.success") }),
      failure: () => ({ title: t("demo.notes.failure") }),
    });
  }

  return (
    <Section id="toast" title="section.toast.title" lead="section.toast.lead">
      <Specimen title="section.toast.states" caption="section.toast.note">
        <Button variant="secondary" onClick={() => toast(t("demo.linkCopied"))}>
          {t("toast.demo.idle")}
        </Button>
        <Button variant="secondary" onClick={() => void exportSummary()}>
          {t("toast.demo.export")}
        </Button>
        <Button variant="secondary" onClick={() => void exportThatFails()}>
          {t("toast.demo.exportFails")}
        </Button>
        <Button variant="secondary" onClick={saveNotes}>
          {t("toast.demo.promise")}
        </Button>
        <Button variant="ghost" onClick={() => toast.dismiss()}>
          {t("toast.demo.dismissAll")}
        </Button>
      </Specimen>
    </Section>
  );
}
