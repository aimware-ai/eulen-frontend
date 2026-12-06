import { useDirection } from "@base-ui/react/direction-provider";
import { Popover } from "@base-ui/react/popover";
import { Brain, Lock, Shapes, Telescope } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useIntl } from "react-intl";
import { cue } from "../../lib/sound/sound";
import { Badge } from "../badge";
import { Button } from "../button";
import { useComposerCompact } from "../composer/compact";
import {
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownRadioGroup,
  DropdownRadioItem,
  DropdownSeparator,
  DropdownTrigger,
} from "../dropdown";
import {
  Modal,
  ModalClose,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
} from "../modal";
import { Tooltip } from "../tooltip";
import "./composer-controls.css";

// ---------- A control's trigger ----------

interface ControlTriggerProps {
  icon: ReactNode;
  /** The words shown beside the icon while there is room. */
  text: string;
  /** The whole name, which begins with or contains `text` (WCAG 2.5.3). */
  name: string;
  locked?: boolean | undefined;
}

/**
 * A menu trigger in the Composer's bar: a small ghost button with its icon and words; under 30 rem its
 * icon alone, named and with a tooltip (C11). A locked control carries a lock after its words.
 */
function MenuControlTrigger({ icon, text, name, locked = false }: ControlTriggerProps) {
  const compact = useComposerCompact();
  if (compact) {
    return (
      <Tooltip label={name}>
        <DropdownTrigger variant="ghost" size="sm" iconOnly label={name}>
          {icon}
        </DropdownTrigger>
      </Tooltip>
    );
  }
  return (
    <DropdownTrigger
      variant="ghost"
      size="sm"
      leadingIcon={icon}
      chevron={false}
      aria-label={name}
      className="eulen-composer-control"
    >
      <span dir="auto">{text}</span>
      {locked ? (
        <Lock className="eulen-composer-control-lock" strokeWidth={2} aria-hidden="true" />
      ) : null}
    </DropdownTrigger>
  );
}

/**
 * "Not in your plan", beside a locked level or capability (C9). Which plans include it is the
 * backend's to say (`CLAUDE.md` §1.1): the words never list plans.
 */
function LockedNote() {
  const intl = useIntl();
  return (
    <Badge variant="outline" size="sm" leadingIcon={<Lock strokeWidth={2} />}>
      {intl.formatMessage({ id: "composerControls.locked" })}
    </Badge>
  );
}

// ---------- Thinking ----------

/** One reasoning level, in the order the backend publishes them (`ReasoningResponse.levels`). */
export interface ThinkingLevel {
  /** The backend's identifier (`none`, `low`, `high`, `max`). */
  id: string;
  /** Its words: from the caller's catalog, or the identifier itself where none exist yet (R2). */
  label: string;
  /** What it means for the answer, in a few words. */
  description?: string | undefined;
  /** Outside the plan's `capabilities.reasoning_levels`: shown, not choosable (blueprint §6.5). */
  locked?: boolean | undefined;
}

export interface ThinkingControlProps {
  levels: readonly ThinkingLevel[];
  /** The level chosen: the account's `reasoning_default`. */
  value: string;
  onValueChange: (id: string) => void;
  /** Where "See plans" leads; offered when a level is locked. */
  onSeePlans?: (() => void) | undefined;
}

/**
 * How much Eulen thinks before it answers (components/ComposerControls.md, blueprint §6.5, R1): a menu
 * of the levels the backend publishes, the chosen one checked. A level the plan does not include is
 * shown with a lock and "Not in your plan", and cannot be chosen; the menu then ends with "See plans".
 */
export function ThinkingControl({
  levels,
  value,
  onValueChange,
  onSeePlans,
}: ThinkingControlProps) {
  const intl = useIntl();
  const current = levels.find((level) => level.id === value);
  const text = current?.label ?? value;
  const anyLocked = levels.some((level) => level.locked);
  return (
    <Dropdown>
      <MenuControlTrigger
        icon={<Brain strokeWidth={2} />}
        text={text}
        name={intl.formatMessage({ id: "composerControls.thinking.trigger" }, { level: text })}
      />
      <DropdownContent side="top" align="start" width="18rem">
        <DropdownRadioGroup
          label={intl.formatMessage({ id: "composerControls.thinking.title" })}
          value={value}
          onValueChange={(next: string) => onValueChange(next)}
        >
          {levels.map((level) => (
            <DropdownRadioItem key={level.id} value={level.id} disabled={level.locked === true}>
              <span className="eulen-composer-option">
                <span className="eulen-composer-option-name" dir="auto">
                  {level.label}
                  {level.locked ? <LockedNote /> : null}
                </span>
                {level.description ? (
                  <span className="eulen-composer-option-description" dir="auto">
                    {level.description}
                  </span>
                ) : null}
              </span>
            </DropdownRadioItem>
          ))}
        </DropdownRadioGroup>
        {anyLocked && onSeePlans ? (
          <>
            <DropdownSeparator />
            <DropdownItem onClick={onSeePlans}>
              {intl.formatMessage({ id: "composerControls.seePlans" })}
            </DropdownItem>
          </>
        ) : null}
      </DropdownContent>
    </Dropdown>
  );
}

// ---------- Skills ----------

/** One of Eulen's skills, as `GET /v1/skills` lists it, in the student's language. */
export interface SkillOption {
  id: string;
  name: string;
  description?: string | undefined;
}

/** A category: at most one of its skills on a message (`SkillCategoryResponse`). */
export interface SkillCategory {
  id: string;
  name: string;
  skills: readonly SkillOption[];
}

export interface SkillsControlProps {
  categories: readonly SkillCategory[];
  /** The skill chosen in each category, by category id; absent or null for none. */
  value: Readonly<Record<string, string | null | undefined>>;
  onValueChange: (category: string, skill: string | null) => void;
}

const NONE = "";

/**
 * Eulen's skills for the next message (components/ComposerControls.md, blueprint §7.5): one group per
 * category, "None" first, at most one skill per category, as the backend requires. Chosen skills show
 * as removable chips in the Composer.
 */
export function SkillsControl({ categories, value, onValueChange }: SkillsControlProps) {
  const intl = useIntl();
  const chosen = categories.flatMap((category) => {
    const id = value[category.id];
    const skill = category.skills.find((option) => option.id === id);
    return skill ? [skill.name] : [];
  });
  const text = intl.formatMessage({ id: "composerControls.skills.trigger" });
  const name =
    chosen.length === 0
      ? text
      : intl.formatMessage(
          { id: "composerControls.skills.chosen" },
          { skills: intl.formatList(chosen, { type: "conjunction" }) },
        );
  return (
    <Dropdown>
      <MenuControlTrigger icon={<Shapes strokeWidth={2} />} text={text} name={name} />
      <DropdownContent side="top" align="start" width="20rem">
        {categories.map((category, index) => (
          <div key={category.id}>
            {index > 0 ? <DropdownSeparator /> : null}
            <DropdownRadioGroup
              label={category.name}
              value={value[category.id] ?? NONE}
              onValueChange={(next: string) =>
                onValueChange(category.id, next === NONE ? null : next)
              }
            >
              <DropdownRadioItem value={NONE}>
                {intl.formatMessage({ id: "composerControls.skills.none" })}
              </DropdownRadioItem>
              {category.skills.map((skill) => (
                <DropdownRadioItem key={skill.id} value={skill.id}>
                  <span className="eulen-composer-option">
                    <span className="eulen-composer-option-name" dir="auto">
                      {skill.name}
                    </span>
                    {skill.description ? (
                      <span className="eulen-composer-option-description" dir="auto">
                        {skill.description}
                      </span>
                    ) : null}
                  </span>
                </DropdownRadioItem>
              ))}
            </DropdownRadioGroup>
          </div>
        ))}
      </DropdownContent>
    </Dropdown>
  );
}

// ---------- Deep research ----------

interface DeepResearchControlOwnProps {
  /** `available` on a plan that has it; `locked` on Idle (blueprint §6.3). */
  state: "available" | "locked";
  /**
   * Starts the run once the student confirms (`POST /v1/threads/{id}/deep-research` with
   * `confirmed: true`). A promise keeps the dialog open with Start pending until it settles; it closes
   * when it resolves and stays open when it rejects, so the screen can say why.
   */
  onStart: () => void | Promise<unknown>;
  /** Where "See plans" leads, from the locked explanation. */
  onSeePlans?: (() => void) | undefined;
}

/**
 * Opened from outside too (the in-thread suggestion's "Go deeper", `ResearchSuggestion`): `open`
 * and `onOpenChange` come together, so a dialog the caller opens can always be closed.
 */
export type DeepResearchControlProps = DeepResearchControlOwnProps &
  (
    | { open?: undefined; onOpenChange?: ((open: boolean) => void) | undefined }
    | { open: boolean; onOpenChange: (open: boolean) => void }
  );

/**
 * Deep research's door beside the Composer (components/ComposerControls.md, blueprint §6.3): always
 * there. On a plan that has it, it asks first, naming the cost, with Start and Never mind; on Idle it is
 * locked and explains itself in a small popover with "See plans".
 */
export function DeepResearchControl({
  state,
  onStart,
  onSeePlans,
  open,
  onOpenChange,
}: DeepResearchControlProps) {
  const intl = useIntl();
  const compact = useComposerCompact();
  const direction = useDirection();
  const [ownOpen, setOwnOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const isOpen = open ?? ownOpen;
  const setOpen = (next: boolean) => {
    if (open === undefined) setOwnOpen(next);
    onOpenChange?.(next);
  };
  const text = intl.formatMessage({ id: "composerControls.research.trigger" });
  const locked = state === "locked";
  const name = locked ? intl.formatMessage({ id: "composerControls.research.lockedName" }) : text;
  const icon = <Telescope strokeWidth={2} />;

  if (locked) {
    const trigger = (
      <Button
        variant="ghost"
        size="sm"
        iconOnly={compact}
        leadingIcon={compact ? undefined : icon}
        aria-label={name}
        className="eulen-composer-control"
      >
        {compact ? (
          <span className="eulen-button-icon" aria-hidden="true">
            {icon}
          </span>
        ) : (
          <>
            <span dir="auto">{text}</span>
            <Lock className="eulen-composer-control-lock" strokeWidth={2} aria-hidden="true" />
          </>
        )}
      </Button>
    );
    return (
      <Popover.Root onOpenChange={(next) => cue(next ? "open" : "close", { emphasis: "subtle" })}>
        <Tooltip label={name} disabled={!compact}>
          <Popover.Trigger render={trigger} />
        </Tooltip>
        <Popover.Portal>
          <Popover.Positioner
            className="eulen-menu-positioner"
            side="top"
            align="start"
            sideOffset={8}
            collisionPadding={12}
          >
            <Popover.Popup
              className="eulen-menu eulen-composer-locked"
              lang={new Intl.Locale(intl.locale).language}
              dir={direction}
            >
              <Popover.Description className="eulen-composer-locked-text" dir="auto">
                {intl.formatMessage({ id: "composerControls.research.locked" })}
              </Popover.Description>
              {onSeePlans ? (
                <Button variant="outline" size="sm" onClick={onSeePlans}>
                  {intl.formatMessage({ id: "composerControls.seePlans" })}
                </Button>
              ) : null}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    );
  }

  const start = () => {
    const result = onStart();
    if (!(result instanceof Promise)) {
      setOpen(false);
      return;
    }
    setPending(true);
    result.then(
      () => {
        setPending(false);
        setOpen(false);
      },
      () => setPending(false),
    );
  };

  return (
    <>
      <Tooltip label={name} disabled={!compact}>
        <Button
          variant="ghost"
          size="sm"
          iconOnly={compact}
          leadingIcon={compact ? undefined : icon}
          aria-label={name}
          aria-haspopup="dialog"
          className="eulen-composer-control"
          onClick={(event) => {
            // The dialog's own `open` cue stands for this press.
            event.preventDefault();
            setOpen(true);
          }}
        >
          {compact ? (
            <span className="eulen-button-icon" aria-hidden="true">
              {icon}
            </span>
          ) : (
            <span dir="auto">{text}</span>
          )}
        </Button>
      </Tooltip>
      <Modal
        open={isOpen}
        onOpenChange={(next, details) => {
          // While the run is being started it cannot be called back, so the dialog stays.
          if (!next && pending) {
            details.cancel();
            return;
          }
          setOpen(next);
        }}
      >
        <ModalContent size="sm" showClose={false}>
          <ModalHeader>
            <ModalTitle>{intl.formatMessage({ id: "composerControls.research.title" })}</ModalTitle>
            <ModalDescription>
              {intl.formatMessage({ id: "composerControls.research.cost" })}
            </ModalDescription>
          </ModalHeader>
          <ModalFooter>
            <ModalClose disabled={pending}>
              {intl.formatMessage({ id: "composerControls.research.cancel" })}
            </ModalClose>
            <Button
              variant="primary"
              loading={pending}
              loadingLabel={intl.formatMessage({ id: "composerControls.research.starting" })}
              onClick={(event) => {
                // The run's own `loading` cue (the Run status card) stands for this press.
                event.preventDefault();
                start();
              }}
            >
              {intl.formatMessage({ id: "composerControls.research.start" })}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
}
