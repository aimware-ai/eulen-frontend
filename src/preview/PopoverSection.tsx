import { Lock, PencilLine, Presentation } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Button } from "../components/button";
import { Input } from "../components/input";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "../components/popover";
import { toast } from "../components/toast/toast";
import { Section, Specimen, useT } from "./Specimen";

/*
 * Demo values for the playground only: this file is compiled out of production builds (vite.config.ts).
 */

/** A kind of document the plan does not include, explained where the student reached for it. */
function LockedKind() {
  const t = useT();
  const label = t("demo.popover.slides");
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            leadingIcon={<Presentation strokeWidth={2} />}
            aria-label={t("demo.popover.slides.locked")}
          >
            <span>{label}</span>
            <Lock className="pg-popover-lock" strokeWidth={2} aria-hidden="true" />
          </Button>
        }
      />
      <PopoverContent
        title={t("demo.popover.locked.title")}
        description={t("demo.popover.locked.body")}
      >
        <Button variant="outline" size="sm" onClick={() => toast(t("demo.popover.plans"))}>
          {t("demo.popover.seePlans")}
        </Button>
      </PopoverContent>
    </Popover>
  );
}

/** One small task beside its trigger: a name changed, checked on submit, and kept when refused. */
function RenameSet() {
  const t = useT();
  // Until it is renamed, the set's name follows the playground's language.
  const [renamed, setRenamed] = useState<string | null>(null);
  const name = renamed ?? t("demo.popover.setName");
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (draft.trim() === "") {
      setError(t("demo.popover.rename.empty"));
      return;
    }
    setRenamed(draft.trim());
    setOpen(false);
  };

  return (
    <div className="pg-popover-rename">
      <span className="pg-popover-name" dir="auto">
        {name}
      </span>
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (next) {
            setDraft(name);
            setError(undefined);
          }
        }}
      >
        <PopoverTrigger
          render={
            <Button variant="ghost" size="sm" leadingIcon={<PencilLine strokeWidth={2} />}>
              {t("demo.popover.rename")}
            </Button>
          }
        />
        <PopoverContent title={t("demo.popover.rename.title")} width="20rem">
          <form className="pg-popover-form" noValidate onSubmit={submit}>
            <Input
              label={t("demo.popover.rename.label")}
              value={draft}
              {...(error === undefined ? {} : { error })}
              onValueChange={(value) => setDraft(value)}
            />
            <div className="pg-popover-actions">
              <PopoverClose>{t("demo.popover.cancel")}</PopoverClose>
              <Button type="submit" size="sm">
                {t("demo.popover.save")}
              </Button>
            </div>
          </form>
        </PopoverContent>
      </Popover>
    </div>
  );
}

/** Popover (docs/design/components/Popover.md): a few words, or one small task, beside its control. */
export function PopoverSection() {
  const t = useT();
  return (
    <Section id="popover" title="section.popover.title" lead="section.popover.lead">
      <Specimen title="popover.explain" caption="popover.explain.caption">
        <LockedKind />
      </Specimen>
      <Specimen title="popover.task" caption="popover.task.caption">
        <RenameSet />
      </Specimen>
      <Specimen title="popover.sides" caption="popover.sides.caption">
        {(["top", "bottom", "inline-start", "inline-end"] as const).map((side) => (
          <Popover key={side}>
            <PopoverTrigger
              render={<Button variant="outline">{t(`popover.side.${side}`)}</Button>}
            />
            <PopoverContent
              side={side}
              align="center"
              title={t("demo.popover.side.title")}
              description={t("demo.popover.side.body")}
            />
          </Popover>
        ))}
      </Specimen>
    </Section>
  );
}
