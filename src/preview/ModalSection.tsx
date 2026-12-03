import { BookOpen, Plus, Trash2 } from "lucide-react";
import { type FormEvent, useId, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button } from "../components/button";
import { Input } from "../components/input";
import {
  ConfirmModal,
  Modal,
  type ModalBackdrop,
  ModalBody,
  ModalClose,
  ModalContent,
  type ModalContentProps,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  type ModalPlacement,
  type ModalSize,
  ModalTitle,
  ModalTrigger,
} from "../components/modal";
import { Select } from "../components/select";
import { toast } from "../components/toast/toast";
import type { MessageId } from "../lib/i18n/messages";
import { Section, Specimen, useT } from "./Specimen";
import { SIMULATED_WORK_MS, wait } from "./timers";
import { COURSE_LABEL, COURSES } from "./tableData";

/** A short modal about one course: the content every size, placement and backdrop shows. */
function CourseModal({
  trigger,
  ...content
}: { trigger: string } & Pick<ModalContentProps, "size" | "placement" | "backdrop">) {
  const t = useT();
  return (
    <Modal>
      <ModalTrigger>{trigger}</ModalTrigger>
      <ModalContent {...content}>
        <ModalHeader>
          <ModalTitle>{t("demo.modal.course.title")}</ModalTitle>
          <ModalDescription>{t("demo.modal.course.description")}</ModalDescription>
        </ModalHeader>
        <ModalBody>
          <p>{t("demo.modal.course.body")}</p>
        </ModalBody>
        <ModalFooter>
          <ModalClose variant="primary">{t("demo.modal.done")}</ModalClose>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

const SIZES: { size: ModalSize; label: MessageId }[] = [
  { size: "sm", label: "button.size.sm" },
  { size: "md", label: "button.size.md" },
  { size: "lg", label: "button.size.lg" },
  { size: "full", label: "modal.size.full" },
];

const PLACEMENTS: { placement: ModalPlacement; label: MessageId }[] = [
  { placement: "center", label: "modal.placement.center" },
  { placement: "top", label: "modal.placement.top" },
  { placement: "bottom", label: "modal.placement.bottom" },
];

const BACKDROPS: { backdrop: ModalBackdrop; label: MessageId }[] = [
  { backdrop: "dim", label: "modal.backdrop.dim" },
  { backdrop: "blur", label: "modal.backdrop.blur" },
  { backdrop: "none", label: "modal.backdrop.none" },
];

const GUIDE: MessageId[] = [
  "demo.modal.long.p1",
  "demo.modal.long.p2",
  "demo.modal.long.p3",
  "demo.modal.long.p4",
  "demo.modal.long.p5",
  "demo.modal.long.p6",
  "demo.modal.long.p7",
  "demo.modal.long.p8",
];

/** Taller than the screen: the body scrolls between a header and actions that stay. */
function LongContent() {
  const t = useT();
  return (
    <Modal>
      <ModalTrigger leadingIcon={<BookOpen />}>{t("demo.modal.long.open")}</ModalTrigger>
      <ModalContent size="sm">
        <ModalHeader>
          <ModalTitle>{t("demo.modal.long.title")}</ModalTitle>
          <ModalDescription>{t("demo.modal.long.description")}</ModalDescription>
        </ModalHeader>
        <ModalBody>
          {GUIDE.map((id) => (
            <p key={id}>{t(id)}</p>
          ))}
        </ModalBody>
        <ModalFooter>
          <ModalClose variant="primary">{t("demo.modal.done")}</ModalClose>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

/** The page holds the state: a plain button opens it, and the line below follows it. */
function Controlled() {
  const t = useT();
  const intl = useIntl();
  const [open, setOpen] = useState(false);
  return (
    <div className="pg-modal-controlled">
      <Button variant="outline" onClick={() => setOpen(true)}>
        {t("demo.modal.controlled.open")}
      </Button>
      <p className="pg-hint" aria-live="polite">
        {intl.formatMessage(
          { id: "demo.modal.controlled.status" },
          { state: open ? "open" : "closed" },
        )}
      </p>
      <Modal open={open} onOpenChange={setOpen}>
        <ModalContent size="sm">
          <ModalHeader>
            <ModalTitle>{t("demo.modal.course.title")}</ModalTitle>
            <ModalDescription>{t("demo.modal.course.description")}</ModalDescription>
          </ModalHeader>
          <ModalBody>
            <p>{t("demo.modal.course.body")}</p>
          </ModalBody>
          <ModalFooter>
            <ModalClose variant="primary">{t("demo.modal.done")}</ModalClose>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </div>
  );
}

/** A name and a course, checked on submit; the button waits in place while the set is created. */
function FormModal() {
  const t = useT();
  const intl = useIntl();
  const formId = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [course, setCourse] = useState<string | null>(COURSES[0] ?? null);
  const [error, setError] = useState<string | undefined>(undefined);
  const [pending, setPending] = useState(false);

  const reset = () => {
    setName("");
    setCourse(COURSES[0] ?? null);
    setError(undefined);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed === "") {
      setError(t("demo.modal.form.name.error"));
      nameRef.current?.focus();
      return;
    }
    setPending(true);
    await wait(SIMULATED_WORK_MS);
    setPending(false);
    setOpen(false);
    reset();
    toast({
      status: "success",
      title: intl.formatMessage({ id: "demo.modal.form.created" }, { name: trimmed }),
    });
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next, details) => {
        // While the set is being created it cannot be called back, so the modal stays.
        if (!next && pending) {
          details.cancel();
          return;
        }
        setOpen(next);
        if (!next) reset();
      }}
      // Typed input is not lost to a stray press outside.
      disablePointerDismissal={name !== ""}
    >
      <ModalTrigger variant="primary" leadingIcon={<Plus />}>
        {t("demo.modal.form.open")}
      </ModalTrigger>
      <ModalContent size="sm" initialFocus={nameRef}>
        <ModalHeader>
          <ModalTitle>{t("demo.modal.form.title")}</ModalTitle>
          <ModalDescription>{t("demo.modal.form.description")}</ModalDescription>
        </ModalHeader>
        <ModalBody>
          <form id={formId} className="pg-form" noValidate onSubmit={(event) => void submit(event)}>
            <Input
              ref={nameRef}
              label={t("demo.modal.form.name")}
              description={t("demo.modal.form.name.hint")}
              value={name}
              maxLength={40}
              required
              autoComplete="off"
              {...(error === undefined ? {} : { error })}
              onValueChange={(value) => {
                setName(value);
                if (error !== undefined && value.trim() !== "") setError(undefined);
              }}
            />
            <Select
              label={t("demo.modal.form.course")}
              value={course}
              fullWidth
              options={COURSES.map((id) => ({ value: id, label: t(COURSE_LABEL[id]) }))}
              onValueChange={setCourse}
            />
          </form>
        </ModalBody>
        <ModalFooter>
          <ModalClose disabled={pending}>{t("modal.cancel")}</ModalClose>
          <Button
            type="submit"
            form={formId}
            loading={pending}
            loadingLabel={t("demo.modal.form.pending")}
          >
            {t("demo.modal.form.submit")}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

/** A destructive action that cannot be undone, confirmed on an alert dialog. */
function Confirmation() {
  const t = useT();
  return (
    <ConfirmModal
      trigger={
        <Button variant="destructive" leadingIcon={<Trash2 />}>
          {t("demo.modal.confirm.open")}
        </Button>
      }
      title={t("demo.modal.confirm.title")}
      description={t("demo.modal.confirm.description")}
      confirmLabel={t("demo.modal.confirm.action")}
      pendingLabel={t("demo.modal.confirm.pending")}
      onConfirm={async () => {
        await wait(SIMULATED_WORK_MS);
        toast({ status: "success", title: t("demo.modal.confirm.done") });
      }}
    />
  );
}

export function ModalSection() {
  const t = useT();
  return (
    <Section id="modal" title="section.modal.title" lead="section.modal.lead">
      <Specimen title="modal.example.sizes" caption="modal.example.sizes.caption">
        {SIZES.map(({ size, label }) => (
          <CourseModal key={size} size={size} trigger={t(label)} />
        ))}
      </Specimen>
      <Specimen title="modal.example.placement" caption="modal.example.placement.caption">
        {PLACEMENTS.map(({ placement, label }) => (
          <CourseModal key={placement} placement={placement} trigger={t(label)} />
        ))}
      </Specimen>
      <Specimen title="modal.example.backdrop" caption="modal.example.backdrop.caption">
        {BACKDROPS.map(({ backdrop, label }) => (
          <CourseModal key={backdrop} backdrop={backdrop} trigger={t(label)} />
        ))}
      </Specimen>
      <Specimen title="modal.example.long" caption="modal.example.long.caption">
        <LongContent />
      </Specimen>
      <Specimen title="modal.example.controlled" caption="modal.example.controlled.caption">
        <Controlled />
      </Specimen>
      <Specimen title="modal.example.form" caption="modal.example.form.caption">
        <FormModal />
      </Specimen>
      <Specimen title="modal.example.confirm" caption="modal.example.confirm.caption">
        <Confirmation />
      </Specimen>
    </Section>
  );
}
