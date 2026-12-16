import { Brain, Lock, Shapes, Telescope, Users } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useIntl } from "react-intl";
import { Badge } from "../badge";
import { Button } from "../button";
import { cue, soundInput } from "../../lib/sound/sound";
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
import { Popover, PopoverContent, PopoverTrigger } from "../popover";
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
 * A menu trigger in the Composer's bar: a small ghost button with its icon and words; where the words
 * would wrap the bar, and under 30 rem, its icon alone, named and with a tooltip (C11). A locked
 * control carries a lock after its words.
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

// ---------- Deep research and Council: capabilities a message can be sent with ----------

interface CapabilityToggleProps {
  /** `available` on a plan that has it; `locked` where the plan does not (C9). */
  state: "available" | "locked";
  /** On: the next message is sent with this capability (Send starts it). */
  active: boolean;
  onActiveChange: (active: boolean) => void;
  /** Where "See plans" leads, from the locked explanation. */
  onSeePlans?: (() => void) | undefined;
}

interface ToggleLook {
  icon: ReactNode;
  text: string;
  lockedName: string;
  locked: string;
}

/**
 * A capability the next message is sent with, beside the Composer: pressed, it stays on (`aria-pressed`)
 * until it is pressed again or the message goes, so it can be chosen before the question is written or
 * after (20-chat.md §19). On a plan without it, it is locked and explains itself in a small popover with
 * "See plans" (C9).
 */
function CapabilityToggle({
  look,
  state,
  active,
  onActiveChange,
  onSeePlans,
}: CapabilityToggleProps & { look: ToggleLook }) {
  const intl = useIntl();
  const compact = useComposerCompact();
  const locked = state === "locked";
  const name = locked ? look.lockedName : look.text;
  const content = compact ? (
    <span className="eulen-button-icon" aria-hidden="true">
      {look.icon}
    </span>
  ) : (
    <>
      <span dir="auto">{look.text}</span>
      {locked ? (
        <Lock className="eulen-composer-control-lock" strokeWidth={2} aria-hidden="true" />
      ) : null}
    </>
  );

  if (locked) {
    const trigger = (
      <Button
        variant="ghost"
        size="sm"
        iconOnly={compact}
        leadingIcon={compact ? undefined : look.icon}
        aria-label={name}
        className="eulen-composer-control"
      >
        {content}
      </Button>
    );
    return (
      <Popover>
        <Tooltip label={name} disabled={!compact}>
          <PopoverTrigger render={trigger} />
        </Tooltip>
        <PopoverContent side="top" aria-label={name} description={look.locked}>
          {onSeePlans ? (
            <Button variant="outline" size="sm" onClick={onSeePlans}>
              {intl.formatMessage({ id: "composerControls.seePlans" })}
            </Button>
          ) : null}
        </PopoverContent>
      </Popover>
    );
  }

  return (
    <Tooltip label={name} disabled={!compact}>
      <Button
        variant="ghost"
        size="sm"
        iconOnly={compact}
        leadingIcon={compact ? undefined : look.icon}
        aria-label={name}
        aria-pressed={active}
        className="eulen-composer-control"
        onClick={(event) => {
          // A choice that stays outranks the press (components/Button.md, Sound).
          event.preventDefault();
          cue("toggle", {
            input: soundInput(event),
            emphasis: "subtle",
            direction: active ? "back" : "forward",
          });
          onActiveChange(!active);
        }}
      >
        {content}
      </Button>
    </Tooltip>
  );
}

export type DeepResearchControlProps = CapabilityToggleProps;

/** Deep research (blueprint §6.3): on, Send asks to confirm its cost, then starts the run. */
export function DeepResearchControl(props: DeepResearchControlProps) {
  const intl = useIntl();
  return (
    <CapabilityToggle
      {...props}
      look={{
        icon: <Telescope strokeWidth={2} />,
        text: intl.formatMessage({ id: "composerControls.research.trigger" }),
        lockedName: intl.formatMessage({ id: "composerControls.research.lockedName" }),
        locked: intl.formatMessage({ id: "composerControls.research.locked" }),
      }}
    />
  );
}

export type CouncilControlProps = CapabilityToggleProps;

/** Council (30-council-and-tasks.md): on, Send convenes it on the question and opens its session. */
export function CouncilControl(props: CouncilControlProps) {
  const intl = useIntl();
  return (
    <CapabilityToggle
      {...props}
      look={{
        icon: <Users strokeWidth={2} />,
        text: intl.formatMessage({ id: "composerControls.council.trigger" }),
        lockedName: intl.formatMessage({ id: "composerControls.council.lockedName" }),
        locked: intl.formatMessage({ id: "composerControls.council.locked" }),
      }}
    />
  );
}

export interface DeepResearchConfirmProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * Starts the run once the student confirms (`POST /v1/threads/{id}/deep-research` with
   * `confirmed: true`). A promise keeps the dialog open with Start pending until it settles; it closes
   * when it resolves and stays open when it rejects, so the screen can say why.
   */
  onStart: () => void | Promise<unknown>;
}

/**
 * Deep research asks first, naming its cost, with Start and Never mind (blueprint §6.3): when a message
 * is sent with Deep research on, and from an answer's "Go deeper" (`ResearchSuggestion`).
 */
export function DeepResearchConfirm({ open, onOpenChange, onStart }: DeepResearchConfirmProps) {
  const intl = useIntl();
  const [pending, setPending] = useState(false);

  const start = () => {
    const result = onStart();
    if (!(result instanceof Promise)) {
      onOpenChange(false);
      return;
    }
    setPending(true);
    result.then(
      () => {
        setPending(false);
        onOpenChange(false);
      },
      () => setPending(false),
    );
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next, details) => {
        // While the run is being started it cannot be called back, so the dialog stays.
        if (!next && pending) {
          details.cancel();
          return;
        }
        onOpenChange(next);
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
  );
}
