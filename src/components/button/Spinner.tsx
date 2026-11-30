const ORBITS = [0, 1, 2] as const;

/**
 * The button's loading indicator: a ring with three orbits turning inside it, tilted 60° apart and a
 * third of a turn out of step (button.css §Loading indicator). Drawn with CSS 3D transforms in the
 * current text color. Decorative: the button announces loading through `aria-busy` and its label.
 */
export function Spinner() {
  return (
    <span className="eulen-spinner" aria-hidden="true">
      <span className="eulen-spinner-shell" />
      {ORBITS.map((index) => (
        <span key={index} className="eulen-spinner-orbit">
          <span className="eulen-spinner-turn">
            <span className="eulen-spinner-ring" />
          </span>
        </span>
      ))}
    </span>
  );
}
