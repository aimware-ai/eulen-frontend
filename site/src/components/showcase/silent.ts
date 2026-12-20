import { setAccountSoundsEnabled } from "../../../../src/lib/sound/preference";

/**
 * The site plays no sound (docs/design/43-site-interaction.md §5). The app's components it draws ask for
 * their cues as they would in the app (a sheet opening, a disclosure turning); the marketing site has no
 * account and no setting to turn them off, so this sets the account-level override, which is kept in
 * memory only and never touches a visitor's own preference on this device. Called once by each module
 * that draws such components, as it loads.
 */
export function keepSilent(): void {
  setAccountSoundsEnabled(false);
}
