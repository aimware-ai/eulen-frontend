import "./spinner.css";

/**
 * Eulen's loading indicator: a ring spinner. A faint full ring with a rounded arc turning around it, in
 * the current text color, sized by its container (1em by default). Decorative: whatever shows it
 * announces the wait in words (`aria-busy`, a status label).
 */
export function Spinner() {
  return (
    <svg className="eulen-spinner" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle className="eulen-spinner-track" cx="12" cy="12" r="9.5" />
      <circle className="eulen-spinner-arc" cx="12" cy="12" r="9.5" />
    </svg>
  );
}
