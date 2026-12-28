/**
 * The usage allowance each paid plan is advertised with, as a multiple of Plus's (founders' instruction,
 * 2026-12-21; `CLAUDE.md` §6, "One usage allowance" and "Founder-instructed exceptions"). Messages
 * and web searches are one allowance wherever plans are priced or compared, never two rows. These
 * multiples are positioning the founders set, not a ratio of the backend's windows: what a student
 * can actually use is what the backend enforces, and the app's usage meters show it as it is.
 */
export const ADVERTISED_ALLOWANCE: Readonly<Record<string, number>> = { plus: 1, pro: 4, max: 6 };
