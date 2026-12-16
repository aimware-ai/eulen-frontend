import { Menu } from "@base-ui/react/menu";
import { Check, ChevronDown, ChevronRight } from "lucide-react";
import { createContext, type MouseEvent, type ReactNode, use } from "react";
import { useReducedMotion } from "../../lib/motion/reduced-motion";
import { cue, soundInput } from "../../lib/sound/sound";
import { Button, type ButtonSize, type ButtonVariant } from "../button/Button";
import { MenuRow } from "../menu/MenuRow";
import { SegmentIndicator } from "../menu/SegmentIndicator";
import { SlidingHighlight } from "../menu/SlidingHighlight";
import "../menu/menu.css";
import "./dropdown.css";
import { remToPx } from "../../lib/layout/scale";

/**
 * Dropdown: a menu of actions or options opened from a trigger (docs/design/components/Dropdown.md).
 * Built on Base UI Menu, so roles, keyboard, typeahead, focus return and collision handling are the
 * primitive's; Eulen adds the surface, the sliding highlight, checked rows, submenus, segmented rows
 * and sound.
 */

function joinClasses(...classes: (string | false | undefined)[]): string {
  return classes.filter(Boolean).join(" ");
}

/** Inside a submenu, content opens to the inline end and lines its first row up with the trigger. */
const NestedContext = createContext(false);
/** Radio items inside a segmented group draw as segments. */
const SegmentedContext = createContext(false);

// ---------- Root ----------

export interface DropdownProps extends Omit<Menu.Root.Props, "modal"> {
  /**
   * `true` locks page scroll and blocks the page while open. Default `false`: the page keeps scrolling,
   * and a click outside closes the menu.
   */
  modal?: boolean;
}

/** Owns the open state. Put a `DropdownTrigger` and a `DropdownContent` inside. */
export function Dropdown({ modal = false, onOpenChange, ...props }: DropdownProps) {
  return (
    <NestedContext value={false}>
      <Menu.Root
        {...props}
        modal={modal}
        onOpenChange={(open, details) => {
          onOpenChange?.(open, details);
          // Opening sounds like picking; closing is a quiet `close`. A choice that closes the menu
          // plays its own `select`, which outranks the close (15-sound.md §5).
          if (details.isCanceled) return;
          if (open) cue("select");
          else cue("close", { emphasis: "subtle" });
        }}
      />
    </NestedContext>
  );
}

// ---------- Trigger ----------

interface DropdownTriggerOwnProps extends Omit<
  Menu.Trigger.Props,
  "className" | "children" | "render"
> {
  /** The trigger's button variant. Default `outline`. */
  variant?: ButtonVariant;
  /** Default `md`. */
  size?: ButtonSize;
  fullWidth?: boolean;
  reduceMotion?: boolean;
  /** An icon before the label. */
  leadingIcon?: ReactNode;
  /** A chevron after the label that turns while the menu is open. Default: shown unless icon-only. */
  chevron?: boolean;
  /** Renders your own trigger element instead of an Eulen button. */
  render?: Menu.Trigger.Props["render"];
  className?: string;
  children: ReactNode;
}

/** An icon-only trigger shows no text, so it must be named. */
export type DropdownTriggerProps = DropdownTriggerOwnProps &
  ({ iconOnly?: false; label?: never } | { iconOnly: true; label: string });

/** The button that opens the menu: an Eulen button (outline by default), or your own element. */
export function DropdownTrigger({
  variant = "outline",
  size = "md",
  fullWidth = false,
  reduceMotion = false,
  leadingIcon,
  chevron,
  iconOnly,
  label,
  render,
  className,
  children,
  ...props
}: DropdownTriggerProps) {
  if (render) {
    return (
      <Menu.Trigger {...props} className={className} render={render}>
        {children}
      </Menu.Trigger>
    );
  }
  const showChevron = chevron ?? !iconOnly;
  return (
    <Menu.Trigger
      {...props}
      // An icon-only trigger is named by `label`; any other keeps the name it was given, if any.
      aria-label={iconOnly ? label : props["aria-label"]}
      render={
        <Button
          variant={variant}
          size={size}
          fullWidth={fullWidth}
          reduceMotion={reduceMotion}
          iconOnly={iconOnly === true}
          leadingIcon={leadingIcon}
          trailingIcon={
            showChevron ? (
              <ChevronDown className="eulen-dropdown-chevron" strokeWidth={2} />
            ) : undefined
          }
          className={joinClasses("eulen-dropdown-trigger", className)}
        />
      }
    >
      {iconOnly ? (
        <span className="eulen-button-icon" aria-hidden="true">
          {children}
        </span>
      ) : (
        children
      )}
    </Menu.Trigger>
  );
}

// ---------- Content ----------

export interface DropdownContentProps extends Omit<
  Menu.Popup.Props,
  "className" | "render" | "style"
> {
  /** Default `bottom`; `inline-end` inside a submenu. */
  side?: Menu.Positioner.Props["side"];
  /** Default `end`, as the split button's menu. */
  align?: Menu.Positioner.Props["align"];
  /**
   * Distance from the trigger in px, or a function of the trigger's and the menu's sizes (a negative
   * trigger height opens the menu over its trigger, as the Action Card's menu does). Default 8 (6 for
   * a submenu).
   */
  sideOffset?: Menu.Positioner.Props["sideOffset"];
  /** Default 0 (−5 for a submenu, so its first row lines up with the trigger row). */
  alignOffset?: number;
  /** Distance kept from the viewport's edges. Default 12. */
  collisionPadding?: number;
  /** A CSS length or px number, or `trigger` to match the trigger's width. Default 14rem. */
  width?: number | string;
  /** The highlight rests on the chosen radio row when nothing else is highlighted. Default `true`. */
  restOnChecked?: boolean;
  className?: string;
  children: ReactNode;
}

/** The menu surface, in a portal, positioned against the trigger; it flips when there is no room. */
export function DropdownContent({
  side,
  align = "end",
  sideOffset,
  alignOffset,
  collisionPadding = remToPx(0.75),
  width,
  restOnChecked = true,
  className,
  children,
  ...props
}: DropdownContentProps) {
  const nested = use(NestedContext);
  const reduced = useReducedMotion();
  const inlineSize =
    width === undefined
      ? undefined
      : width === "trigger"
        ? "var(--anchor-width)"
        : typeof width === "number"
          ? `${width}px`
          : width;
  return (
    <Menu.Portal>
      <Menu.Positioner
        className="eulen-menu-positioner"
        side={side ?? (nested ? "inline-end" : "bottom")}
        align={align}
        sideOffset={sideOffset ?? remToPx(nested ? 0.375 : 0.5)}
        alignOffset={alignOffset ?? (nested ? -5 : 0)}
        collisionPadding={collisionPadding}
      >
        <Menu.Popup
          {...props}
          className={joinClasses("eulen-menu", className)}
          style={inlineSize ? { inlineSize } : undefined}
          data-reduced-motion={reduced ? "" : undefined}
          data-moving-highlight={reduced ? undefined : ""}
        >
          {reduced ? null : <SlidingHighlight restOnChecked={restOnChecked} />}
          {children}
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  );
}

// ---------- Rows ----------

interface RowLook {
  /** An icon before the label, hidden from assistive technology. */
  icon?: ReactNode;
  /** `destructive` for an action that deletes or discards. */
  variant?: "default" | "destructive";
  /** Lines the label up with rows that have an icon. */
  inset?: boolean;
}

function rowAttributes({
  variant = "default",
  inset,
}: {
  variant?: RowLook["variant"] | undefined;
  inset?: boolean | undefined;
}) {
  return { "data-variant": variant, "data-inset": inset ? "" : undefined };
}

/** A keyboard shortcut shown at the row's end. Keys stay left to right in Arabic too. */
function Shortcut({ keys }: { keys: string }) {
  return (
    <kbd className="eulen-menu-shortcut" dir="ltr" aria-hidden="true">
      {keys}
    </kbd>
  );
}

export interface DropdownItemProps
  extends Omit<Menu.Item.Props, "className" | "children" | "render">, RowLook {
  /**
   * The shortcut that does the same thing, as shown ("⌘D", "Ctrl+D"). It is only shown: the app
   * handles the key itself. Give the row `aria-keyshortcuts` too, so screen readers announce it.
   */
  shortcut?: string;
  /** An icon at the row's end, for example an external-link glyph. */
  trailingIcon?: ReactNode;
  children: ReactNode;
}

/** An action. Choosing it closes the menu, unless `closeOnClick={false}`. */
export function DropdownItem({
  icon,
  variant,
  inset,
  shortcut,
  trailingIcon,
  children,
  onClick,
  ...props
}: DropdownItemProps) {
  return (
    <Menu.Item
      {...props}
      {...rowAttributes({ variant, inset })}
      className="eulen-menu-item"
      onClick={(event) => {
        onClick?.(event);
        cue("select", { input: soundInput(event) });
      }}
    >
      <MenuRow
        icon={icon}
        end={
          shortcut || trailingIcon ? (
            <>
              {shortcut ? <Shortcut keys={shortcut} /> : null}
              {trailingIcon ? <span aria-hidden="true">{trailingIcon}</span> : null}
            </>
          ) : undefined
        }
      >
        {children}
      </MenuRow>
    </Menu.Item>
  );
}

export interface DropdownLinkItemProps
  extends Omit<Menu.LinkItem.Props, "className" | "children">, RowLook {
  trailingIcon?: ReactNode;
  children: ReactNode;
}

/** A row that is a real link. Following it closes the menu, unless `closeOnClick={false}`. */
export function DropdownLinkItem({
  icon,
  variant,
  inset,
  trailingIcon,
  closeOnClick = true,
  children,
  onClick,
  ...props
}: DropdownLinkItemProps) {
  return (
    <Menu.LinkItem
      {...props}
      {...rowAttributes({ variant, inset })}
      closeOnClick={closeOnClick}
      className="eulen-menu-item"
      onClick={(event) => {
        onClick?.(event);
        cue("select", { input: soundInput(event) });
      }}
    >
      <MenuRow
        icon={icon}
        end={trailingIcon ? <span aria-hidden="true">{trailingIcon}</span> : undefined}
      >
        {children}
      </MenuRow>
    </Menu.LinkItem>
  );
}

const CHECK = <Check strokeWidth={2} />;

export interface DropdownCheckboxItemProps
  extends Omit<Menu.CheckboxItem.Props, "className" | "children" | "render">, RowLook {
  children: ReactNode;
}

/** A setting that turns on or off. The menu stays open, so several can be changed at once. */
export function DropdownCheckboxItem({
  icon,
  variant,
  inset,
  children,
  onCheckedChange,
  ...props
}: DropdownCheckboxItemProps) {
  return (
    <Menu.CheckboxItem
      {...props}
      {...rowAttributes({ variant, inset })}
      className="eulen-menu-item"
      onCheckedChange={(checked, details) => {
        onCheckedChange?.(checked, details);
        cue("toggle", { direction: checked ? "forward" : "back" });
      }}
    >
      <MenuRow
        icon={icon}
        end={
          <Menu.CheckboxItemIndicator className="eulen-menu-check">
            {CHECK}
          </Menu.CheckboxItemIndicator>
        }
      >
        {children}
      </MenuRow>
    </Menu.CheckboxItem>
  );
}

export interface DropdownRadioGroupProps extends Omit<
  Menu.RadioGroup.Props,
  "className" | "render"
> {
  /** `segmented` draws the choices side by side in one row, for a few short options. */
  variant?: "default" | "segmented";
  /** A visible label above the choices, which also names the group. */
  label?: string;
  children: ReactNode;
}

/** One choice among several. Name it with `label` (shown) or `aria-label`. */
export function DropdownRadioGroup({
  variant = "default",
  label,
  children,
  ...props
}: DropdownRadioGroupProps) {
  const reduced = useReducedMotion();
  const segmented = variant === "segmented";
  return (
    <Menu.RadioGroup {...props} className="eulen-menu-group" data-variant={variant}>
      {label ? <Menu.GroupLabel className="eulen-menu-label">{label}</Menu.GroupLabel> : null}
      {segmented ? (
        <SegmentedContext value>
          <div className="eulen-menu-segments" data-moving-indicator={reduced ? undefined : ""}>
            {reduced ? null : <SegmentIndicator />}
            {children}
          </div>
        </SegmentedContext>
      ) : (
        children
      )}
    </Menu.RadioGroup>
  );
}

/** Which way a new choice moved from the current one, for the cue's direction (15-sound.md §4). */
function choiceDirection(item: Element): "forward" | "back" | undefined {
  const group = item.closest(".eulen-menu-group");
  const current = group?.querySelector("[data-checked]");
  if (!current || current === item) return undefined;
  // oxlint-disable-next-line no-bitwise -- compareDocumentPosition returns a bit mask.
  return current.compareDocumentPosition(item) & Node.DOCUMENT_POSITION_FOLLOWING
    ? "forward"
    : "back";
}

/** A choice sounds `select`, in the direction it moved (15-sound.md §4). */
function soundChoice(event: MouseEvent<HTMLDivElement>): void {
  const direction = choiceDirection(event.currentTarget);
  cue("select", { input: soundInput(event), ...(direction ? { direction } : {}) });
}

export interface DropdownRadioItemProps
  extends Omit<Menu.RadioItem.Props, "className" | "children" | "render">, RowLook {
  /** The label. A segment may hold only an `icon`; then give it `aria-label`. */
  children?: ReactNode;
}

/** One option of a `DropdownRadioGroup`: a row with a check, or a segment. */
export function DropdownRadioItem({
  icon,
  variant,
  inset,
  children,
  onClick,
  ...props
}: DropdownRadioItemProps) {
  const segmented = use(SegmentedContext);
  if (segmented) {
    return (
      <Menu.RadioItem
        {...props}
        className="eulen-menu-segment"
        data-highlight="none"
        onClick={(event) => {
          soundChoice(event);
          onClick?.(event);
        }}
      >
        {icon ? (
          <span className="eulen-menu-item-icon" aria-hidden="true">
            {icon}
          </span>
        ) : null}
        {children ? <span dir="auto">{children}</span> : null}
      </Menu.RadioItem>
    );
  }
  return (
    <Menu.RadioItem
      {...props}
      {...rowAttributes({ variant, inset })}
      className="eulen-menu-item"
      data-rest=""
      onClick={(event) => {
        soundChoice(event);
        onClick?.(event);
      }}
    >
      <MenuRow
        icon={icon}
        end={
          <Menu.RadioItemIndicator className="eulen-menu-check">{CHECK}</Menu.RadioItemIndicator>
        }
      >
        {children}
      </MenuRow>
    </Menu.RadioItem>
  );
}

// ---------- Structure ----------

export interface DropdownGroupProps extends Omit<Menu.Group.Props, "className" | "render"> {
  /** A visible label above the rows, which also names the group. */
  label?: string;
  children: ReactNode;
}

/** Related rows, optionally under a label. */
export function DropdownGroup({ label, children, ...props }: DropdownGroupProps) {
  return (
    <Menu.Group {...props} className="eulen-menu-group">
      {label ? <Menu.GroupLabel className="eulen-menu-label">{label}</Menu.GroupLabel> : null}
      {children}
    </Menu.Group>
  );
}

/** A hairline between groups of rows. */
export function DropdownSeparator() {
  return <Menu.Separator className="eulen-menu-separator" />;
}

// ---------- Submenus ----------

export type DropdownSubProps = Menu.SubmenuRoot.Props;

/** A submenu. Put a `DropdownSubTrigger` and a `DropdownContent` inside. */
export function DropdownSub({ onOpenChange, ...props }: DropdownSubProps) {
  return (
    <NestedContext value>
      <Menu.SubmenuRoot
        {...props}
        onOpenChange={(open, details) => {
          onOpenChange?.(open, details);
          // A submenu sounds however it opens, as the split button's menu does on hover.
          if (details.isCanceled) return;
          if (open) cue("select");
          else cue("close", { emphasis: "subtle" });
        }}
      />
    </NestedContext>
  );
}

export interface DropdownSubTriggerProps
  extends Omit<Menu.SubmenuTrigger.Props, "className" | "children" | "render">, RowLook {
  children: ReactNode;
}

/** The row that opens a submenu: on hover, click, Enter, Space or the arrow toward the inline end. */
export function DropdownSubTrigger({
  icon,
  variant,
  inset,
  children,
  ...props
}: DropdownSubTriggerProps) {
  return (
    <Menu.SubmenuTrigger
      {...props}
      {...rowAttributes({ variant, inset })}
      className="eulen-menu-item"
    >
      <MenuRow
        icon={icon}
        end={<ChevronRight className="eulen-menu-chevron" strokeWidth={2} aria-hidden="true" />}
      >
        {children}
      </MenuRow>
    </Menu.SubmenuTrigger>
  );
}
