import { Moon, Sun } from "lucide-react";
import { useIntl } from "react-intl";
import { IconButton } from "../../components/button";
import { Tooltip } from "../../components/tooltip";
import { setAppearance, useAppearanceSetting } from "../../lib/appearance/appearance";
import { useMediaQuery } from "../../lib/layout/media";
import { cue } from "../../lib/sound/sound";
/**
 * The appearance, a press away (components/Rail.md §Account): from what is on screen now, light or dark,
 * to the other, kept on this device as the choice in Settings is. "Match this device" stays in Settings.
 */
export function AppearanceShortcut() {
  const intl = useIntl();
  const { appearance } = useAppearanceSetting();
  const deviceDark = useMediaQuery("(prefers-color-scheme: dark)", false);
  const dark = appearance === "dark" || (appearance === "device" && deviceDark);
  const label = intl.formatMessage({ id: dark ? "rail.appearance.light" : "rail.appearance.dark" });
  return (
    <Tooltip label={label}>
      <IconButton
        variant="ghost"
        label={label}
        onClick={(event) => {
          // The press's own sound is the toggle's.
          event.preventDefault();
          cue("toggle", { direction: dark ? "back" : "forward" });
          setAppearance(dark ? "light" : "dark");
        }}
      >
        {dark ? <Sun strokeWidth={2} /> : <Moon strokeWidth={2} />}
      </IconButton>
    </Tooltip>
  );
}
