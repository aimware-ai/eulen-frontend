/**
 * What the site has in place of Cuelume, the app's sound (vite.config.ts): it plays none
 * (docs/design/43-site-interaction.md §5). The app's parts it draws still ask for their cues, and nothing
 * answers, so no visitor downloads sounds they would never hear.
 */
const nothing = () => undefined;

export const play = nothing;
export const setEnabled = nothing;
export const setTheme = nothing;
export const unlock = nothing;
export const bind = () => nothing;
