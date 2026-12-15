import { useIntl } from "react-intl";
import {
  Dropdown,
  DropdownContent,
  DropdownRadioGroup,
  DropdownRadioItem,
  DropdownTrigger,
} from "../dropdown";

/**
 * How a message sent while an answer is running meets it (eulen-backend `TurnRequestMode`): `queue`
 * runs after it, the default; `steer` stops it (keeping what it wrote) and runs next.
 */
export type SendMode = "queue" | "steer";

export interface SendModeMenuProps {
  mode: SendMode;
  onModeChange: (mode: SendMode) => void;
}

/**
 * The choice of whether a message sent while an answer runs waits for it or goes now, on the Dropdown's
 * surface and highlight: the Composer's and a message's editor's (components/Composer.md, Message.md).
 * Offered only while an answer runs, since it means nothing otherwise.
 */
export function SendModeMenu({ mode, onModeChange }: SendModeMenuProps) {
  const intl = useIntl();
  const modeLabel = intl.formatMessage({
    id: mode === "steer" ? "composer.mode.steer" : "composer.mode.queue",
  });
  return (
    <Dropdown>
      <DropdownTrigger
        variant="ghost"
        size="sm"
        className="eulen-composer-mode"
        aria-label={intl.formatMessage({ id: "composer.mode.trigger" }, { mode: modeLabel })}
      >
        {modeLabel}
      </DropdownTrigger>
      <DropdownContent align="start" side="top" width="16rem">
        <DropdownRadioGroup
          label={intl.formatMessage({ id: "composer.mode.label" })}
          value={mode}
          onValueChange={(next: SendMode) => onModeChange(next)}
        >
          <DropdownRadioItem value="queue">
            {intl.formatMessage({ id: "composer.mode.queue" })}
          </DropdownRadioItem>
          <DropdownRadioItem value="steer">
            {intl.formatMessage({ id: "composer.mode.steer" })}
          </DropdownRadioItem>
        </DropdownRadioGroup>
      </DropdownContent>
    </Dropdown>
  );
}
